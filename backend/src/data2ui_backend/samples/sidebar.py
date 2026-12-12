"""One project with several controls in the order the sidebar displays them."""

from protobuf import Oneof

from rhein.data2ui.v1.data2ui_pb import CaseView, Control, ControlData, ControlOption, Section

from ..store import CaseStore


def project() -> CaseView:
    def field(key, component, label, kind, value, **settings):
        control = Control(
            component=component,
            label=label,
            editable=True,
            data=ControlData(value=Oneof(kind, value)),
            **settings,
        )
        return Section(id=key, content=Oneof("control", control))

    return CaseView(
        case_id="PROJECT-018",
        sections=[
            field(
                "stage",
                "ChipList",
                "Project stage",
                "selected_id",
                "review",
                options=[
                    ControlOption(id="draft", label="Draft"),
                    ControlOption(id="review", label="Review"),
                    ControlOption(id="ready", label="Ready"),
                ],
            ),
            field("due", "DatePicker", "Due date", "date", "2026-12-18"),
            field("progress", "Slider", "Completion", "number", 65, min=0, max=100, step=5),
            field(
                "team",
                "DropDownList",
                "Team",
                "selected_id",
                "design",
                options=[
                    ControlOption(id="design", label="Design"),
                    ControlOption(id="delivery", label="Delivery"),
                    ControlOption(id="support", label="Support"),
                ],
            ),
            field("priority", "Rating", "Priority", "number", 3, min=1, max=5, step=1),
            field("reminders", "Switch", "Send reminders", "checked", False),
            field("name", "TextBox", "Project name", "text", "December review"),
            field(
                "notes",
                "TextArea",
                "Notes",
                "text",
                "Review the proposal with the team before sharing the final version.",
            ),
        ],
    )


def seed(store: CaseStore) -> None:
    store.save(project())
