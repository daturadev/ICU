from __future__ import annotations

import phonenumbers
from phonenumbers import geocoder, carrier, timezone as pn_timezone

from app.models.search import ModuleResult, ModuleStatus, QueryType
from app.modules.base import BaseModule


class PhoneLookupModule(BaseModule):
    name = "Phone Intelligence"
    category = "phone"
    applicable_to = [QueryType.PHONE]

    async def run(self, query: str, query_type: QueryType) -> ModuleResult:
        raw = query.strip()
        if not raw.startswith("+"):
            raw = "+" + raw

        try:
            parsed = phonenumbers.parse(raw, None)
        except phonenumbers.NumberParseException:
            # Try with US default
            parsed = phonenumbers.parse(query, "US")

        valid = phonenumbers.is_valid_number(parsed)
        possible = phonenumbers.is_possible_number(parsed)

        number_type_map = {
            phonenumbers.PhoneNumberType.MOBILE: "Mobile",
            phonenumbers.PhoneNumberType.FIXED_LINE: "Fixed Line",
            phonenumbers.PhoneNumberType.FIXED_LINE_OR_MOBILE: "Fixed/Mobile",
            phonenumbers.PhoneNumberType.TOLL_FREE: "Toll Free",
            phonenumbers.PhoneNumberType.PREMIUM_RATE: "Premium Rate",
            phonenumbers.PhoneNumberType.VOIP: "VoIP",
            phonenumbers.PhoneNumberType.PERSONAL_NUMBER: "Personal Number",
            phonenumbers.PhoneNumberType.UNKNOWN: "Unknown",
        }

        number_type = phonenumbers.number_type(parsed)

        return ModuleResult(
            module=self.name,
            category=self.category,
            status=ModuleStatus.SUCCESS,
            data={
                "raw_input": query,
                "e164": phonenumbers.format_number(parsed, phonenumbers.PhoneNumberFormat.E164),
                "international": phonenumbers.format_number(parsed, phonenumbers.PhoneNumberFormat.INTERNATIONAL),
                "national": phonenumbers.format_number(parsed, phonenumbers.PhoneNumberFormat.NATIONAL),
                "country_code": parsed.country_code,
                "national_number": str(parsed.national_number),
                "valid": valid,
                "possible": possible,
                "number_type": number_type_map.get(number_type, "Unknown"),
                "location": geocoder.description_for_number(parsed, "en"),
                "carrier_name": carrier.name_for_number(parsed, "en"),
                "timezones": list(pn_timezone.time_zones_for_number(parsed)),
            },
        )
