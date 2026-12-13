from typing import Annotated

from fastapi import Query


PageLimit = Annotated[int, Query(ge=1, le=100)]
PageOffset = Annotated[int, Query(ge=0, le=2**63 - 1)]


def page_data(rows, offset, limit, serialize):
    return {
        "data": [serialize(row) for row in rows[:limit]],
        "next_offset": offset + limit if len(rows) > limit else None,
    }
