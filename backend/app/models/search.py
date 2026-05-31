from __future__ import annotations

import re
import ipaddress
from datetime import datetime, timezone
from enum import Enum
from typing import Any, Optional

from pydantic import BaseModel, Field


class QueryType(str, Enum):
    EMAIL = "email"
    USERNAME = "username"
    DOMAIN = "domain"
    IP = "ip"
    PHONE = "phone"
    NAME = "name"
    AUTO = "auto"


class ModuleStatus(str, Enum):
    SUCCESS = "success"
    ERROR = "error"
    SKIPPED = "skipped"


class ModuleResult(BaseModel):
    module: str
    category: str
    status: ModuleStatus
    data: Optional[dict[str, Any]] = None
    error: Optional[str] = None
    duration: float = 0.0
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class SearchRequest(BaseModel):
    query: str
    query_type: QueryType = QueryType.AUTO


class SearchInit(BaseModel):
    query: str
    detected_type: QueryType
    module_count: int


class SearchComplete(BaseModel):
    total_modules: int
    successful: int
    failed: int
    duration: float


def detect_query_type(query: str) -> QueryType:
    q = query.strip()

    if re.match(r"^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$", q):
        return QueryType.EMAIL

    try:
        ipaddress.ip_address(q)
        return QueryType.IP
    except ValueError:
        pass

    phone_clean = re.sub(r"[\s\-\(\)\+\.]", "", q)
    if re.match(r"^\d{7,15}$", phone_clean) and not re.search(r"[a-zA-Z]", q):
        return QueryType.PHONE

    if (
        "." in q
        and " " not in q
        and re.match(r"^[a-zA-Z0-9][a-zA-Z0-9.\-]*\.[a-zA-Z]{2,}(/.*)?$", q)
    ):
        return QueryType.DOMAIN

    if " " in q:
        return QueryType.NAME

    return QueryType.USERNAME
