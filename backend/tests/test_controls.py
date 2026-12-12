"""The backend chooses the component and checks the operator's update against its own state."""

import asyncio
import math

import pytest
from connectrpc.code import Code
from connectrpc.errors import ConnectError
from protobuf import Oneof

from data2ui_backend import server
from data2ui_backend.control_validation import valid_edit
from data2ui_backend.samples.controls import examples, seed
from data2ui_backend.samples.sidebar import project
from data2ui_backend.store import CaseStore
from rhein.data2ui.v1.data2ui_pb import (
    Control,
    ControlData,
    ControlInput,
    SubmitInputRequest,
    WatchCaseRequest,
)


@pytest.fixture
def backend(monkeypatch):
    monkeypatch.setattr(server, "current_person", lambda name: name)
    store = CaseStore()
    seed(store)
    return server.Data2UiBackend(store)


def request(name, kind, value, *, component=None, section_id="field"):
    edit = ControlInput(component=component or name, data=ControlData(value=Oneof(kind, value)))
    return SubmitInputRequest(
        case_id="CONTROL-" + name, section_id=section_id, input=Oneof("control", edit)
    )


def test_catalog_has_unique_names_and_round_trips():
    fields = examples()
    assert len({f.component for f in fields}) == len(fields)
    for original in fields:
        field = Control.from_binary(original.to_binary())
        assert field.to_binary() == original.to_binary()
        assert valid_edit(field, field.data) == field.editable


@pytest.mark.parametrize(
    ("name", "kind", "value"),
    [
        ("DatePicker", "date", "2028-02-29"),
        ("TimePicker", "time", "13:05"),
        ("DateTimePicker", "date_time", "2026-12-27T14:30"),
        (
            "DateRangePicker",
            "date_range",
            ControlData.DateRange(start="2026-12-27", end="2026-12-28"),
        ),
        ("TextArea", "text", "Notes & changes"),
        ("MaskedTextBox", "text", "009864"),
        ("Switch", "checked", True),
        ("NumericTextBox", "number", 90),
        ("DropDownList", "selected_id", "draft"),
        ("MultiSelect", "selection", ControlData.Selection(ids=["ready"])),
    ],
)
def test_submit_is_streamed_without_changing_the_control(backend, name, kind, value):
    async def run():
        edit = request(name, kind, value)
        wire = SubmitInputRequest.from_binary(edit.to_binary())
        stream = backend.watch_case(WatchCaseRequest(case_id=edit.case_id), "Ana")
        first = (await anext(stream)).view.sections[0].content.value
        await backend.submit_input(wire, "Ana")
        current = (await asyncio.wait_for(anext(stream), 1)).view.sections[0].content.value
        assert first.component == current.component == name
        assert first.label == current.label
        assert first.data.to_binary() != current.data.to_binary()
        assert current.data.to_binary() == edit.input.value.data.to_binary()
        await stream.aclose()

    asyncio.run(run())


@pytest.mark.parametrize(
    ("name", "kind", "value"),
    [
        ("DatePicker", "date", "2026-02-29"),
        ("DatePicker", "date", "1899-12-31"),
        ("DatePicker", "date", "2100-01-01"),
        ("DatePicker", "text", "2026-12-18"),
        ("DateTimePicker", "date_time", "2026-12-18T09:00Z"),
        ("TimePicker", "time", "25:00"),
        (
            "DateRangePicker",
            "date_range",
            ControlData.DateRange(start="2026-12-18", end="2026-12-12"),
        ),
        ("Switch", "text", "yes"),
        ("Rating", "number", 6),
        ("Rating", "number", math.nan),
        ("Slider", "number", 37),
        ("ColorPicker", "text", "red"),
        ("MaskedTextBox", "text", "123-456"),
        ("MaskedTextBox", "text", "123"),
        ("MaskedTextBox", "text", "1234x6"),
        ("DropDownList", "selected_id", "not-offered"),
        ("MultiSelect", "selection", ControlData.Selection(ids=["ready", "ready"])),
        ("ListBox", "selection", ControlData.Selection(ids=["missing"])),
        ("TextBox", "text", "a" * 5001),
        ("TextBox", "text", "😀" * 2501),
        ("Message", "text", "changed"),
        ("Grid", "table", ControlData.Table()),
    ],
)
def test_invalid_or_read_only_edits_leave_the_view_unchanged(backend, name, kind, value):
    edit = request(name, kind, value)
    before = backend._store.get(edit.case_id, "Ana").to_binary()
    with pytest.raises(ConnectError) as failure:
        asyncio.run(backend.submit_input(edit, "Ana"))
    assert failure.value.code == Code.INVALID_ARGUMENT
    assert backend._store.get(edit.case_id, "Ana").to_binary() == before


def test_component_override_still_sends_the_original_name(backend):
    for change in [{"component": "Calendar"}, {"section_id": "replaced"}]:
        wrong = request("DatePicker", "date", "2027-01-01", **change)
        with pytest.raises(ConnectError) as failure:
            asyncio.run(backend.submit_input(wrong, "Ana"))
        assert failure.value.code == Code.FAILED_PRECONDITION


def test_an_unapproved_user_cannot_edit_a_control(backend):
    edit = request("Switch", "checked", True)
    with pytest.raises(ConnectError) as failure:
        asyncio.run(backend.submit_input(edit, "Guest"))
    assert failure.value.code == Code.PERMISSION_DENIED


def test_sidebar_saves_one_field_without_replacing_siblings(backend):
    original = project()
    backend._store.save(original)
    assert len(original.sections) == len({s.id for s in original.sections}) == 8
    for section in original.sections:
        field = section.content.value
        assert valid_edit(field, field.data)
    edit = request("TextArea", "text", "Updated notes", section_id="notes")
    edit.case_id = original.case_id
    asyncio.run(backend.submit_input(edit, "Ana"))
    current = backend._store.get(edit.case_id, "Ben")
    assert [s.id for s in current.sections] == [s.id for s in original.sections]
    for old, new in zip(original.sections, current.sections, strict=True):
        if new.id == "notes":
            assert new.content.value.data.value.value == "Updated notes"
        else:
            assert new.to_binary() == old.to_binary()
    asyncio.run(backend.submit_input(edit, "Ana"))
    assert backend._store.get(edit.case_id, "Ben").to_binary() == current.to_binary()
