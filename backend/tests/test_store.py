import asyncio

import pytest
from protobuf import Oneof

from data2ui_backend.demo import seed, steps, view
from data2ui_backend.limit import PerMinute
from data2ui_backend.store import CaseStore, InputRejectedError, InvalidInputError
from data2ui_backend.web import find
from rhein.data2ui.v1.data2ui_pb import Briefing, CaseView, Feedback, NextSteps, Section


@pytest.fixture
def store() -> CaseStore:
    store = CaseStore()
    store.save(view("A", next_steps=steps("eins", "zwei"), feedback=Feedback()))
    return store


def section(store: CaseStore, kind: type, person: str = "Ana"):
    return next(s for s in store.get("A", person).sections if isinstance(s.content.value, kind))


def test_step_records_person_and_can_be_undone(store):
    section_id = section(store, NextSteps).id
    store.set_step("A", section_id, "s1", True, "Ana")
    step = section(store, NextSteps).content.value.steps[0]
    assert (step.done, step.done_by, step.done_at is not None) == (True, "Ana", True)
    store.set_step("A", section_id, "s1", False, "Ana")
    step = section(store, NextSteps).content.value.steps[0]
    assert (step.done, step.done_by, step.done_at) == (False, "", None)


def test_same_input_twice_acts_like_once(store):
    section_id = section(store, NextSteps).id
    store.set_step("A", section_id, "s1", True, "Ana")
    first = section(store, NextSteps).content.value.steps[0]
    store.set_step("A", section_id, "s1", True, "Ben")
    again = section(store, NextSteps).content.value.steps[0]
    assert (again.done_by, again.done_at) == ("Ana", first.done_at)


def test_input_for_replaced_assessment_is_rejected(store):
    old = section(store, NextSteps).id
    store.save(CaseView(case_id="A"))
    with pytest.raises(InputRejectedError, match="neuer"):
        store.set_step("A", old, "s1", True, "Ana")


def test_input_for_wrong_section_or_step_is_rejected(store):
    with pytest.raises(InputRejectedError):
        store.set_step("A", section(store, Feedback).id, "s1", True, "Ana")
    with pytest.raises(InputRejectedError):
        store.set_step("A", section(store, NextSteps).id, "s9", True, "Ana")


@pytest.mark.parametrize(("stars", "comment"), [(0, ""), (6, ""), (3, "x" * 501)])
def test_feedback_outside_limits_is_invalid(store, stars, comment):
    with pytest.raises(InvalidInputError):
        store.set_feedback("A", section(store, Feedback).id, stars, comment, "Ana")


def test_feedback_belongs_to_one_person_and_one_assessment(store):
    section_id = section(store, Feedback).id
    store.set_feedback("A", section_id, 2, " passt nicht ", "Ana")
    own = section(store, Feedback, "Ana").content.value
    assert (own.stars, own.comment) == (2, "passt nicht")
    assert not section(store, Feedback, "Ben").content.value.stars
    # Eine neue Auswertung beginnt ohne Bewertung.
    store.save(view("A", feedback=Feedback()))
    assert not section(store, Feedback, "Ana").content.value.stars
    with pytest.raises(InputRejectedError):
        store.set_feedback("A", section_id, 5, "", "Ana")


def test_assessments_get_new_ids_even_within_one_second():
    first, second = (
        view("A", briefing=Briefing(text="x")),
        view("A", briefing=Briefing(text="x")),
    )
    assert first.sections[0].id != second.sections[0].id


def test_watch_sends_current_state_then_changes_of_this_case_only(store):
    async def scenario():
        received = []

        async def read():
            async for current in store.watch("A", "Ana", keepalive=60):
                received.append(len(current.sections))

        task = asyncio.create_task(read())
        await asyncio.sleep(0)
        store.save(view("B", briefing=Briefing(text="x")))
        await asyncio.sleep(0)
        store.save(view("A", briefing=Briefing(text="x")))
        await asyncio.sleep(0.01)
        task.cancel()
        return received

    assert asyncio.run(scenario()) == [2, 1]


def test_watch_sends_a_sign_of_life_and_leaves_nothing_behind(store):
    async def scenario():
        received = []

        async def read(case_id: str):
            async for current in store.watch(case_id, "Ana", keepalive=0.01):
                received.append(current)

        tasks = [
            asyncio.create_task(read("A")),
            asyncio.create_task(read("gibt-es-nicht")),
        ]
        await asyncio.sleep(0.05)
        store.save(view("A", briefing=Briefing(text="neu")))
        await asyncio.sleep(0.02)
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
        return received

    received = asyncio.run(scenario())
    assert None in received
    assert isinstance(received[-1], CaseView | None)
    assert any(
        r is not None and r.sections and r.sections[0].content.field == "briefing" for r in received
    )
    assert (store._changed, store._watchers) == ({}, {})


def test_slow_reader_skips_states_but_gets_the_newest(store):
    async def scenario():
        reader = store.watch("A", "Ana", keepalive=60)
        await anext(reader)
        for text in ("eins", "zwei", "drei"):
            store.save(view("A", briefing=Briefing(text=text)))
        newest = await anext(reader)
        await reader.aclose()
        return newest.sections[0].content.value.text

    assert asyncio.run(scenario()) == "drei"


def test_limit_counts_each_person_for_one_minute():
    limit = PerMinute(2)
    assert [limit.take("Ana", now) for now in (0, 1, 59, 60)] == [True, True, False, True]
    assert limit.take("Ben", 59)
    # Wer eine Minute lang nichts gesendet hat, hinterlässt keinen Eintrag.
    assert limit.take("Cem", 200)
    assert limit._times.keys() == {"Cem"}


def test_feedback_in_one_case_never_shows_in_another():
    store = CaseStore()
    for case_id in ("A", "B"):
        store.save(
            CaseView(
                case_id=case_id, sections=[Section(id="f", content=Oneof("feedback", Feedback()))]
            )
        )
    store.set_feedback("A", "f", 1, "nur hier", "Ana")
    assert store.get("A", "Ana").sections[0].content.value.stars == 1
    assert not store.get("B", "Ana").sections[0].content.value.stars
    # Eine neue Auswertung für B räumt die Bewertung von A nicht weg.
    store.save(CaseView(case_id="B"))
    assert store.get("A", "Ana").sections[0].content.value.comment == "nur hier"


def test_demo_data_survives_the_wire():
    store = CaseStore()
    seed(store)
    for case_id in ("DEMO-2001", "DEMO-2002", "DEMO-2003"):
        current = store.get(case_id, "Ana")
        assert CaseView.from_binary(current.to_binary()) == current


def test_web_app_never_leaves_its_folder(tmp_path):
    root = tmp_path / "web"
    (root / "code").mkdir(parents=True)
    (root / "index.html").write_text("app")
    (root / "code" / "a.py").write_text("x")
    (tmp_path / "secret.txt").write_text("x")
    index = root / "index.html"
    assert find(root, "/code/a.py") == root / "code" / "a.py"
    # Seiten der Web-App bekommen index.html, fehlende Dateien nicht.
    assert find(root, "/beispiele/groesse") == index
    assert find(root, "/guides/fehlt.md") is None
    assert find(root, "/../secret.txt") is None
    assert find(root, "/code/../../secret.txt") is None
    assert find(root, "/..") == index
