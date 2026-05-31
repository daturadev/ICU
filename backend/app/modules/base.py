from __future__ import annotations

import time
from abc import ABC, abstractmethod

from app.models.search import ModuleResult, ModuleStatus, QueryType


class BaseModule(ABC):
    name: str = ""
    category: str = ""
    applicable_to: list[QueryType] = []

    def applies_to(self, query_type: QueryType) -> bool:
        return query_type in self.applicable_to

    async def execute(self, query: str, query_type: QueryType) -> ModuleResult:
        start = time.perf_counter()
        try:
            result = await self.run(query, query_type)
        except Exception as exc:
            result = ModuleResult(
                module=self.name,
                category=self.category,
                status=ModuleStatus.ERROR,
                error=str(exc),
            )
        result.duration = round(time.perf_counter() - start, 3)
        return result

    @abstractmethod
    async def run(self, query: str, query_type: QueryType) -> ModuleResult:
        ...
