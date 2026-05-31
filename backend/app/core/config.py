from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "ICU"
    cors_origins: list[str] = ["http://localhost:5173", "http://localhost:3000"]

    # Optional API keys — modules degrade gracefully when absent
    hibp_api_key: str = ""
    shodan_api_key: str = ""
    hunter_api_key: str = ""
    dehashed_email: str = ""
    dehashed_api_key: str = ""
    intelx_api_key: str = ""
    ipinfo_token: str = ""
    virustotal_api_key: str = ""
    urlscan_api_key: str = ""
    numverify_api_key: str = ""

    request_timeout: int = 12
    username_check_timeout: int = 6
    max_concurrent_modules: int = 30


settings = Settings()
