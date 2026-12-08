from dataclasses import dataclass
from typing import Optional


@dataclass
class FlaskAdminAuthDTO:
    ip_address: Optional[str] = None
    user_agent: Optional[str] = None
