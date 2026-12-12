"""Validate an edit against the control definition held by the server."""

import math
import re
from datetime import date, datetime, time

from rhein.data2ui.v1.data2ui_pb import Control, ControlData


def valid_edit(field: Control, data: ControlData | None) -> bool:
    if not field.editable or not field.has_field("data") or field.data.value is None:
        return False
    if data is None or data.value is None or field.data.value.field != data.value.field:
        return False
    value = data.value.value
    ids = {o.id for o in field.options}
    match data.value.field:
        case "checked":
            return True
        case "text":
            if field.component == "MaskedTextBox":
                return bool(
                    re.fullmatch(r"[0 ()-]{1,64}", field.mask)
                    and re.fullmatch(r"[0-9]+", value)
                    and field.mask.count("0") == len(value)
                )
            if field.component == "ColorPicker":
                return bool(re.fullmatch(r"#[0-9a-fA-F]{6}", value))
            # Match the browser's UTF-16 length limit, including supplementary characters.
            return len(value.encode("utf-16-le")) <= 10_000
        case "number":
            if not math.isfinite(value):
                return False
            if field.has_field("min") and value < field.min:
                return False
            if field.has_field("max") and value > field.max:
                return False
            if field.component == "Rating":
                maximum = field.max if field.has_field("max") else 5
                if not value.is_integer() or not 0 <= value <= maximum:
                    return False
            if field.has_field("step"):
                if not field.step > 0:
                    return False
                offset = (value - (field.min if field.has_field("min") else 0)) / field.step
                if not math.isfinite(offset) or abs(offset - round(offset)) > 1e-7:
                    return False
            return True
        case "selected_id":
            return value in ids
        case "selection":
            return len(value.ids) == len(set(value.ids)) and set(value.ids) <= ids
        case "date" | "time" | "date_time" | "date_range":
            return valid_calendar_value(data)
        case _:
            # Tables, series and events are display data.
            return False


def valid_calendar_value(data: ControlData) -> bool:
    """Require the canonical, local date and minute formats from the contract."""
    value = data.value.value
    try:
        match data.value.field:
            case "date":
                return valid_date(value)
            case "time":
                return (
                    len(value) == 5
                    and time.fromisoformat(value).isoformat(timespec="minutes") == value
                )
            case "date_time":
                return (
                    len(value) == 16
                    and valid_date(value[:10])
                    and datetime.fromisoformat(value).isoformat(timespec="minutes") == value
                )
            case "date_range":
                return (
                    valid_date(value.start) and valid_date(value.end) and value.start <= value.end
                )
    except ValueError:
        return False
    return False


def valid_date(value: str) -> bool:
    day = date.fromisoformat(value)
    return 1900 <= day.year <= 2099 and day.isoformat() == value
