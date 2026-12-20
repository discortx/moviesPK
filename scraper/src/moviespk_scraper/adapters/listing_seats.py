"""Read only an explicit remaining count on a single screening element."""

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
