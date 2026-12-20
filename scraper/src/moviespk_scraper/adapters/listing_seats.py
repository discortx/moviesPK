"""Explicit inventory evidence scoped to one screening element."""

import re

from selectolax.lexbor import LexborNode


def listing_count(node: LexborNode) -> int | None:
    values = set()
    for key in ("data-seats-available", "data-remaining-seats"):
        value = node.attributes.get(key)
        if value is not None:
            if not re.fullmatch(r"[0-9]{1,5}", value.strip()):
                return None
            values.add(int(value))
    for key in ("aria-label", "title"):
        label = node.attributes.get(key) or ""
        match = re.fullmatch(
            r"([0-9]{1,5}) seats? (?:left|available|remaining)", label.strip(), re.I
        )
        if match:
            values.add(int(match[1]))
    return values.pop() if len(values) == 1 else None


_STATUS = {
    "sold out": "sold_out",
    "house full": "sold_out",
    "limited seats": "limited",
    "limited seats available": "limited",
    "selling fast": "selling_fast",
    "sales closed": "sales_closed",
}


def status_label(label: str) -> str | None:
    return _STATUS.get(" ".join(label.lower().split()))


def _hidden(node: LexborNode) -> bool:
    attrs = node.attributes
    return (
        "hidden" in attrs
        or attrs.get("aria-hidden") == "true"
        or bool(
            re.search(
                r"(?:display\s*:\s*none|visibility\s*:\s*hidden)", attrs.get("style") or "", re.I
            )
        )
    )


def listing_status(node: LexborNode) -> str | None:
    """Use explicit screening labels only. Ignore scripts, comments and CSS class names."""
    if _hidden(node):
        return None
    labels = [node.attributes.get(k) for k in ("aria-label", "title", "data-seat-status")]
    for child in node.css("img[alt], .seat-status, .availability-status"):
        current: LexborNode | None = child
        while current is not None and current != node and not _hidden(current):
            current = current.parent
        if current == node:
            labels.append(child.attributes.get("alt") if child.tag == "img" else child.text())
    statuses = {value for label in labels if label and (value := status_label(label))}
    return statuses.pop() if len(statuses) == 1 else None
