"""One live case per control. The browser chooses a case, the backend supplies its contents."""

from datetime import UTC, datetime, timedelta

from protobuf import Oneof
from protobuf.wkt import Timestamp

from rhein.data2ui.v1.data2ui_pb import CaseView, Control, ControlData, ControlOption, Section

from ..store import CaseStore


def examples() -> list[Control]:
    fields: list[Control] = []
    stages = [
        ControlOption(id="draft", label="Draft", description="Write the first proposal."),
        ControlOption(id="review", label="Review", description="Check the proposal with the team."),
        ControlOption(id="ready", label="Ready", description="Share the approved version."),
    ]

    def add(names, label, kind, value, *, editable=True, **settings):
        for name in names.split():
            fields.append(
                Control(
                    component=name,
                    label=label,
                    editable=editable,
                    data=ControlData(value=Oneof(kind, value)),
                    **settings,
                )
            )

    add("DatePicker Calendar", "Due date", "date", "2026-12-18")
    add("TimePicker", "Review time", "time", "09:30")
    add("DateTimePicker", "Next review", "date_time", "2026-12-18T09:30")
    add(
        "DateRangePicker",
        "Review window",
        "date_range",
        ControlData.DateRange(start="2026-12-14", end="2026-12-18"),
    )
    add("TextBox", "Project name", "text", "December review")
    add("TextArea", "Notes", "text", "Bring the revised proposal.")
    add("MaskedTextBox", "Reference number", "text", "123456", mask="000-000")
    add("ColorPicker", "Label colour", "text", "#2469ad")
    add("NumericTextBox Slider", "Completion", "number", 65, min=0, max=100, step=5)
    add("Rating", "Priority", "number", 3, min=1, max=5, step=1)
    add("CheckBox Switch Button Fab", "Send reminders", "checked", False)
    add(
        "Mention",
        "Comment with @team",
        "text",
        "Thanks @Design",
        options=[
            ControlOption(id="design", label="Design"),
            ControlOption(id="delivery", label="Delivery"),
        ],
    )
    add("AutoComplete", "Suggested stage", "text", "Review", options=stages)
    add(
        "DropDownList ComboBox RadioButton ChipList SpeedDial DropDownButton SplitButton",
        "Project stage",
        "selected_id",
        "review",
        options=stages,
    )
    add(
        "MultiSelect ListBox",
        "Stages to include",
        "selection",
        ControlData.Selection(ids=["draft", "review"]),
        options=stages,
    )
    add(
        "Accordion Tab Breadcrumb Toolbar Stepper Menu ContextMenu Carousel",
        "Review process",
        "selected_id",
        "review",
        options=stages,
        editable=False,
    )
    tree = [
        ControlOption(id="team", label="Project team"),
        ControlOption(id="design", label="Design", parent_id="team"),
        ControlOption(id="delivery", label="Delivery", parent_id="team"),
    ]
    add("DropDownTree", "Responsible team", "selected_id", "design", options=tree)
    add("TreeView", "Teams", "selected_id", "design", options=tree, editable=False)
    add("Skeleton", "Preview", "text", "Preparing the next review", editable=False)
    add("AppBar", "Workspace", "text", "December planning", editable=False)
    add("Badge", "Status", "text", "Ready", editable=False)
    add(
        "Card Message Dialog Tooltip Toast",
        "Review notes",
        "text",
        "Two proposals are ready for review.",
        editable=False,
    )
    add(
        "Grid",
        "Review list",
        "table",
        ControlData.Table(
            columns=["Team", "Stage", "Items"],
            rows=[
                ControlData.Table.Row(cells=["Design", "Ready", "4"]),
                ControlData.Table.Row(cells=["Delivery", "Review", "7"]),
                ControlData.Table.Row(cells=["Support", "Draft", "2"]),
            ],
        ),
        editable=False,
    )
    add(
        "Chart ColumnChart BarChart AreaChart PieChart DoughnutChart",
        "Items by stage",
        "series",
        ControlData.Series(
            points=[
                ControlData.Series.Point(label=stage.label, value=value)
                for stage, value in zip(stages, (7, 12, 9), strict=True)
            ]
        ),
        editable=False,
    )
    start = datetime(2026, 12, 18, 9, 30, tzinfo=UTC)
    add(
        "Schedule",
        "Upcoming events",
        "events",
        ControlData.Events(
            items=[
                ControlData.Events.Event(
                    label=label,
                    start=Timestamp.from_datetime(start + timedelta(days=i)),
                    end=Timestamp.from_datetime(start + timedelta(days=i, minutes=45)),
                )
                for i, label in enumerate(["Proposal review", "Project update"])
            ]
        ),
        editable=False,
    )
    return fields


def seed(store: CaseStore) -> None:
    for field in examples():
        store.save(
            CaseView(
                case_id="CONTROL-" + field.component,
                sections=[Section(id="field", content=Oneof("control", field))],
            )
        )
