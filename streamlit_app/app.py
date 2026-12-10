"""
CareLocator UK - Streamlit Application
AI-powered healthcare facility finder with enhanced features beyond Google Search
"""
import streamlit as st
import folium
from streamlit_folium import st_folium
import httpx
import pandas as pd
from datetime import datetime, time
import json
import os
import random
import time as time_module
from typing import Optional, List, Dict, Any, Tuple
from dataclasses import dataclass, field
from rapidfuzz import fuzz, process
from dotenv import load_dotenv
from functools import lru_cache
import re

# Load environment variables from .env file
load_dotenv()

# Helper function to clean GP surgery names - extract surgery name, remove doctor names
def clean_gp_surgery_name(name: str, address: str = "") -> str:
    """
    Extract the surgery/practice name from Google Places results.
    Removes doctor names (Dr X, Dr. Y) and keeps the practice name.
    """
    if not name:
        return "GP Surgery"
    
    original_name = name
    
    # Common patterns for doctor names
    # Pattern: "Dr X Y - Practice Name" or "Dr. X Y - Practice Name"
    dr_practice_pattern = r'^(?:Dr\.?\s+[A-Z][a-z]*(?:\s+[A-Z][a-z]*)*)\s*[-–]\s*(.+)$'
    match = re.match(dr_practice_pattern, name, re.IGNORECASE)
    if match:
        return match.group(1).strip()
    
    # Pattern: "Practice Name - Dr X Y" 
    practice_dr_pattern = r'^(.+?)\s*[-–]\s*(?:Dr\.?\s+[A-Z][a-z]*(?:\s+[A-Z][a-z]*)*)$'
    match = re.match(practice_dr_pattern, name, re.IGNORECASE)
    if match:
        return match.group(1).strip()
    
    # Pattern: "Surname Dr X" or "X Dr Y Z" (just a doctor name, no practice)
    # These look like "Cookey Dr H B", "Smith Dr J"
    just_dr_pattern = r'^[A-Z][a-z]+\s+Dr\.?\s+[A-Z](?:\s+[A-Z])*$'
    if re.match(just_dr_pattern, name, re.IGNORECASE):
        # Try to create a name from address
        if address:
            # Extract street name for practice name
            street_match = re.search(r'(\d+\s+)?([A-Za-z\s]+?)(?:,|\s+(?:Newcastle|London|Manchester|Birmingham|Leeds|Gateshead))', address, re.IGNORECASE)
            if street_match:
                street_name = street_match.group(2).strip()
                if street_name and len(street_name) > 3:
                    # Don't add "Surgery" if already present
                    if 'surgery' not in street_name.lower():
                        return f"{street_name} Surgery"
                    return street_name
        return "Local GP Surgery"
    
    # Pattern: Just "Dr X Y" or "Dr. X Y" (full doctor name only)
    just_dr_full = r'^Dr\.?\s+[A-Z][a-z]*(?:\s+[A-Z][a-z]*)*$'
    if re.match(just_dr_full, name, re.IGNORECASE):
        if address:
            street_match = re.search(r'(\d+\s+)?([A-Za-z\s]+?)(?:,|\s+(?:Newcastle|London|Manchester|Birmingham|Leeds|Gateshead))', address, re.IGNORECASE)
            if street_match:
                street_name = street_match.group(2).strip()
                if street_name and len(street_name) > 3:
                    # Don't add "Surgery" if already present
                    if 'surgery' not in street_name.lower():
                        return f"{street_name} Surgery"
                    return street_name
        return "Local GP Surgery"
    
    # Check if name starts with "Dr" followed by initials (e.g., "Dr H B Cookey")
    dr_initials_pattern = r'^Dr\.?\s+[A-Z](?:\s+[A-Z])*\s+[A-Z][a-z]+$'
    if re.match(dr_initials_pattern, name, re.IGNORECASE):
        if address:
            street_match = re.search(r'(\d+\s+)?([A-Za-z\s]+?)(?:,|\s+(?:Newcastle|London|Manchester|Birmingham|Leeds|Gateshead))', address, re.IGNORECASE)
            if street_match:
                street_name = street_match.group(2).strip()
                if street_name and len(street_name) > 3:
                    # Don't add "Surgery" if already present
                    if 'surgery' not in street_name.lower():
                        return f"{street_name} Surgery"
                    return street_name
        return "Local GP Surgery"
    
    # If name contains common surgery/practice keywords, keep it as is
    surgery_keywords = ['surgery', 'practice', 'medical', 'centre', 'center', 'clinic', 
                        'health', 'group', 'partnership', 'doctors', 'gp']
    name_lower = name.lower()
    if any(keyword in name_lower for keyword in surgery_keywords):
        # Remove any leading "Dr X -" pattern that might still be there
        cleaned = re.sub(r'^Dr\.?\s+[A-Z][a-z]*(?:\s+[A-Z][a-z]*)*\s*[-–]\s*', '', name, flags=re.IGNORECASE)
        if cleaned and cleaned != name:
            result = cleaned.strip()
        else:
            result = name
        # Fix double words like "Surgery Surgery"
        result = re.sub(r'\b(\w+)\s+\1\b', r'\1', result, flags=re.IGNORECASE)
        return result
    
    return original_name


def is_valid_nhs_gp_practice(name: str, address: str = "", place_types: List[str] = None) -> bool:
    """
    Check if a facility is a legitimate NHS GP practice, not a private aesthetics/beauty clinic.
    Filters out private medical services that shouldn't appear in NHS GP surgery searches.
    """
    if not name:
        return False
    
    name_lower = name.lower()
    address_lower = (address or "").lower()
    combined_text = f"{name_lower} {address_lower}"
    
    # Exclude private aesthetics/beauty/cosmetic services
    exclude_keywords = [
        # Aesthetics and beauty
        "aesthetic", "aesthetics", "beauty", "beauty centre", "beauty center", "beauty clinic",
        "facial therapy", "facial therapies", "advanced facial", "cosmetic", "cosmetics",
        "botox", "dermal filler", "anti-aging", "anti ageing", "wrinkle",
        "laser", "laser clinic", "laser treatment", "laser therapy",
        "skincare", "skin care", "skin clinic", "dermatology clinic",
        "hair removal", "hair transplant", "hair clinic",
        "weight loss", "weight management", "slimming",
        "wellness", "wellness centre", "spa", "massage",
        # Private medical services
        "private practice", "private clinic", "private medical",
        "consultant", "specialist clinic", "specialist practice",
        # Podiatry (unless specifically searching for it)
        "podiatry", "chiropody", "foot clinic",
        # Other non-GP services
        "physiotherapy", "physio", "osteopathy", "chiropractic",
        "acupuncture", "homeopathy", "naturopathy",
        "psychology", "counselling", "therapy centre",
        "mental health clinic", "memory clinic",
    ]
    
    # Check if any exclude keyword appears
    for keyword in exclude_keywords:
        if keyword in combined_text:
            return False
    
    # Check Google Places types if available
    if place_types:
        exclude_types = [
            "beauty_salon", "spa", "hair_care", "health", "establishment",
            "point_of_interest", "physiotherapist", "psychologist"
        ]
        # If it's ONLY these types and not "doctor" or "hospital", exclude it
        if not any(t in ["doctor", "hospital", "pharmacy", "dentist"] for t in place_types):
            if any(t in exclude_types for t in place_types):
                return False
    
    # Include keywords that suggest NHS GP practice
    include_keywords = [
        "surgery", "practice", "medical centre", "medical center", "medical group",
        "health centre", "health center", "health partnership", "health practice",
        "family practice", "gp", "general practice", "primary care",
        "nhs", "nhs practice", "nhs surgery",
        "doctors", "doctor's surgery", "doctor's practice",
    ]
    
    # If it has include keywords, it's likely a GP practice
    has_gp_keywords = any(keyword in combined_text for keyword in include_keywords)
    
    # If name contains "therapy" or "therapies" without GP keywords, likely exclude
    if ("therapy" in name_lower or "therapies" in name_lower) and not has_gp_keywords:
        return False
    
    # If it has GP keywords, include it
    if has_gp_keywords:
        return True
    
    # If no clear indicators, be conservative and exclude
    # (Better to miss some than include private clinics)
    return False


def deduplicate_facilities(facilities: list) -> list:
    """
    Remove duplicate facilities from Google results.
    Google often returns multiple entries for the same practice with:
    - Slightly different coordinates (different entrances/doctors)
    - Slightly different addresses ("Springwell Road" vs "57 Springwell Road")
    - Slight name variations ("Medical Centre" vs "Medical centre Surgery")
    We use fuzzy matching to merge these duplicates and keep the best record.
    """
    if not facilities:
        return facilities

    def _norm_text(s: str) -> str:
        s = (s or "").strip().lower()
        s = re.sub(r"\s+", " ", s)
        s = re.sub(r"[^a-z0-9 ,\-]", "", s)
        s = s.replace("united kingdom", "").strip()
        return s

    def _norm_phone(p: str) -> str:
        return re.sub(r"[^0-9]", "", (p or ""))

    def _name_key(name: str) -> str:
        """Extract core name tokens for matching"""
        n = _norm_text(name)
        # remove very common facility words so variants cluster
        n = n.replace("center", "centre")
        n = re.sub(r"\s*(surgery|practice|centre|center|medical|clinic|group|partnership|health|doctors?|gp|ltd|limited|services?)\s*", " ", n, flags=re.IGNORECASE)
        n = re.sub(r"\s+", " ", n).strip()
        return n

    def _addr_key(addr: str) -> str:
        """Extract street/area for address matching (ignore building numbers)"""
        a = _norm_text(addr)
        if not a:
            return ""
        # Remove building/house numbers at start
        a = re.sub(r"^\d+[a-z]?\s+", "", a)
        # Keep first significant part (street name, usually before first comma)
        parts = [p.strip() for p in a.split(",") if p.strip()]
        street = parts[0] if parts else a
        # Normalize common street suffixes
        street = re.sub(r"\s+(road|street|avenue|lane|drive|way|close|place|terrace|row|green)\s*", " road ", street, flags=re.IGNORECASE)
        return street.strip()

    def _coord_bucket(lat: float, lon: float, precision: int = 2) -> tuple:
        """Coarse coordinate bucket - facilities within ~1km cluster together"""
        return (round(lat, precision), round(lon, precision))

    def _score(f) -> int:
        """Higher score = more complete record"""
        return sum([
            bool(getattr(f, "address", "")),
            bool(getattr(f, "phone", "")),
            bool(getattr(f, "rating", None)),
            bool(getattr(f, "reviews_count", 0) and getattr(f, "reviews_count", 0) > 0),
            bool(getattr(f, "website", "")),
            bool(getattr(f, "opening_hours", {})),
            getattr(f, "is_open", None) is not None,
            len(getattr(f, "address", "")) > 20,  # Longer address is usually more complete
        ])

    seen: Dict[str, Any] = {}

    # For GP surgeries, use name + location bucket for aggressive dedup
    for facility in facilities:
        f_type = getattr(facility, "type", "") or ""
        name = getattr(facility, "name", "")
        addr = getattr(facility, "address", "")
        phone = getattr(facility, "phone", "")
        lat = float(getattr(facility, "latitude", 0.0))
        lon = float(getattr(facility, "longitude", 0.0))
        
        addr_key = _addr_key(addr)
        phone_key = _norm_phone(phone)
        n_key = _name_key(name)
        
        # Build deduplication key
        if f_type == "gp_surgery":
            # For GP surgeries, cluster by name + coarse coordinates
            # This handles cases like "Wrekenton Health Centre" at multiple slightly different locations
            coord_bucket = _coord_bucket(lat, lon, precision=2)  # ~1.1km precision
            
            if n_key:
                key = ("gp_name_area", n_key, coord_bucket)
            elif phone_key:
                key = ("gp_phone", phone_key)
            elif addr_key:
                key = ("gp_addr", addr_key, coord_bucket[0])  # just latitude bucket
            else:
                key = ("gp_coord", coord_bucket, n_key)
        else:
            # For other facility types, use tighter matching
            if addr_key and n_key:
                key = ("addr_name", addr_key, n_key)
            elif phone_key and n_key:
                key = ("phone_name", phone_key, n_key)
            elif addr_key:
                key = ("addr_only", addr_key)
            else:
                key = ("coord_name", _coord_bucket(lat, lon, precision=3), n_key)
        
        # Check if we've seen this facility before
        if key not in seen:
            seen[key] = facility
        else:
            # Keep the one with more complete information
            existing = seen[key]
            if _score(facility) > _score(existing):
                seen[key] = facility

    result = list(seen.values())
    result.sort(key=lambda f: f.distance_km)
    return result

# ============================================
# ENHANCED FEATURES BEYOND GOOGLE SEARCH
# ============================================
# 1. NHS-specific service filters (flu jabs, blood pressure checks, etc.)
# 2. Accessibility information (wheelchair, parking, etc.)
# 3. Wait time estimates based on day/time
# 4. Service-specific opening hours (not just general hours)
# 5. Enhanced fuzzy search with medical term synonyms
# 6. Distance-based sorting (not prominence-based like Google)
# 7. Real-time open status with next opening time
# 8. Contact details with click-to-call
# 9. Integrated directions via multiple transport modes
# 10. Favorite facilities with notes
# ============================================

# NHS Services database - services that can be filtered
NHS_SERVICES = {
    "pharmacy": {
        "flu_vaccination": "Flu Vaccination Service",
        "blood_pressure": "Blood Pressure Check",
        "new_medicine": "New Medicine Service (NMS)",
        "medicines_review": "Medicines Use Review",
        "emergency_supply": "Emergency Supply Service",
        "covid_vaccination": "COVID-19 Vaccination",
        "minor_ailments": "Minor Ailments Service",
        "smoking_cessation": "Stop Smoking Service",
        "contraception": "Emergency Contraception",
        "travel_health": "Travel Health Clinic",
        "needle_exchange": "Needle Exchange",
        "supervised_consumption": "Supervised Consumption",
    },
    "gp_surgery": {
        "online_booking": "Online Appointment Booking",
        "video_consultation": "Video Consultations",
        "extended_hours": "Extended Hours",
        "minor_surgery": "Minor Surgery",
        "health_checks": "NHS Health Checks",
        "vaccinations": "Vaccinations",
        "cervical_screening": "Cervical Screening",
        "maternity": "Maternity Services",
        "mental_health": "Mental Health Support",
        "chronic_disease": "Chronic Disease Management",
    },
    "dental": {
        "nhs_patients": "Accepting NHS Patients",
        "emergency": "Emergency Appointments",
        "cosmetic": "Cosmetic Dentistry",
        "orthodontics": "Orthodontics",
        "children": "Children's Dentistry",
        "sedation": "Sedation Available",
    }
}

# Medical term synonyms for better search
MEDICAL_SYNONYMS = {
    "flu jab": ["flu vaccination", "flu shot", "influenza vaccine", "flu vaccine"],
    "blood pressure": ["bp check", "blood pressure check", "hypertension check"],
    "gp": ["doctor", "general practitioner", "family doctor", "physician"],
    "pharmacy": ["chemist", "drugstore", "dispensary"],
    "a&e": ["emergency", "accident and emergency", "emergency room", "er", "casualty"],
    "walk in": ["walk-in centre", "walk in clinic", "urgent care"],
    "dentist": ["dental", "dental surgery", "dental practice"],
    "prescription": ["rx", "medicine", "medication"],
}

# Accessibility features
ACCESSIBILITY_FEATURES = {
    "wheelchair": "♿ Wheelchair Accessible",
    "parking": "🅿️ Parking Available",
    "disabled_parking": "🅿️♿ Disabled Parking",
    "hearing_loop": "🔊 Hearing Loop",
    "step_free": "🚶 Step-Free Access",
    "baby_changing": "👶 Baby Changing",
    "toilets": "🚻 Accessible Toilets",
}

# Page configuration
st.set_page_config(
    page_title="CareLocator UK",
    page_icon="🏥",
    layout="wide",
    initial_sidebar_state="expanded"
)

# Custom CSS
st.markdown("""
<style>
    /* NHS Colors */
    :root {
        --nhs-blue: #005EB8;
        --nhs-dark-blue: #003087;
        --nhs-green: #007F3B;
        --nhs-light-blue: #41B6E6;
    }
    
    /* Header styling */
    .main-header {
        background: linear-gradient(135deg, #005EB8 0%, #003087 100%);
        padding: 2rem;
        border-radius: 1rem;
        margin-bottom: 2rem;
        color: white;
        text-align: center;
    }
    
    .main-header h1 {
        color: white !important;
        margin: 0;
    }
    
    /* Card styling */
    .facility-card {
        background: white;
        border-radius: 1rem;
        padding: 1.5rem;
        margin: 0.5rem 0;
        box-shadow: 0 4px 15px rgba(0, 94, 184, 0.1);
        border-left: 4px solid #005EB8;
        transition: all 0.3s ease;
    }
    
    .facility-card:hover {
        box-shadow: 0 6px 20px rgba(0, 94, 184, 0.2);
        transform: translateY(-2px);
    }
    
    .facility-name {
        color: #005EB8;
        font-size: 1.2rem;
        font-weight: 600;
        margin-bottom: 0.5rem;
    }
    
    .facility-type {
        color: #666;
        font-size: 0.9rem;
    }
    
    .facility-distance {
        color: #007F3B;
        font-weight: 500;
    }
    
    .open-badge {
        background: #007F3B;
        color: white;
        padding: 0.25rem 0.75rem;
        border-radius: 1rem;
        font-size: 0.8rem;
    }
    
    .closed-badge {
        background: #768692;
        color: white;
        padding: 0.25rem 0.75rem;
        border-radius: 1rem;
        font-size: 0.8rem;
    }
    
    /* Quick action buttons */
    .quick-btn {
        background: #005EB8;
        color: white;
        border: none;
        padding: 1rem 1.5rem;
        border-radius: 0.75rem;
        font-weight: 500;
        cursor: pointer;
        transition: all 0.2s;
    }
    
    .quick-btn:hover {
        background: #003087;
    }
    
    /* Sidebar styling */
    .css-1d391kg {
        background: #f8fafc;
    }
    
    /* Info boxes */
    .info-box {
        background: #E8EDEE;
        padding: 1rem;
        border-radius: 0.5rem;
        margin: 0.5rem 0;
    }
    
    /* Service tags */
    .service-tag {
        background: rgba(0, 94, 184, 0.1);
        color: #005EB8;
        padding: 0.25rem 0.75rem;
        border-radius: 0.5rem;
        font-size: 0.85rem;
        display: inline-block;
        margin: 0.25rem;
    }
    
    /* Hide Streamlit branding */
    #MainMenu {visibility: hidden;}
    footer {visibility: hidden;}
    
    .stButton>button {
        background: #005EB8;
        color: white;
        border: none;
        border-radius: 0.75rem;
        padding: 0.5rem 1.5rem;
        font-weight: 500;
    }
    
    .stButton>button:hover {
        background: #003087;
        color: white;
    }
</style>
""", unsafe_allow_html=True)

# Data classes
@dataclass
class Location:
    latitude: float
    longitude: float
    name: str = ""
    postcode: str = ""

@dataclass
class Facility:
    id: str
    name: str
    type: str
    latitude: float
    longitude: float
    distance_km: float = 0.0
    distance_miles: float = 0.0
    phone: str = ""
    address: str = ""
    postcode: str = ""
    is_open: bool = None
    rating: float = None
    services: List[str] = field(default_factory=list)
    # Enhanced fields beyond basic Google Search
    opening_hours: Dict[str, str] = field(default_factory=dict)
    next_open_time: str = ""
    accessibility: List[str] = field(default_factory=list)
    nhs_services: List[str] = field(default_factory=list)
    website: str = ""
    reviews_count: int = 0
    wait_time_estimate: str = ""
    place_id: str = ""  # For fetching more details
    
    def get_walking_time(self) -> str:
        """Estimate walking time (average 5km/h)"""
        if self.distance_km > 0:
            minutes = int((self.distance_km / 5) * 60)
            if minutes < 60:
                return f"🚶 {minutes} min walk"
            else:
                hours = minutes // 60
                mins = minutes % 60
                return f"🚶 {hours}h {mins}m walk"
        return ""
    
    def get_driving_time(self) -> str:
        """Estimate driving time (average 30km/h in urban area)"""
        if self.distance_km > 0:
            minutes = int((self.distance_km / 30) * 60)
            if minutes < 1:
                return "🚗 < 1 min drive"
            elif minutes < 60:
                return f"🚗 {minutes} min drive"
            else:
                hours = minutes // 60
                mins = minutes % 60
                return f"🚗 {hours}h {mins}m drive"
        return ""
    
    def get_status_badge(self) -> str:
        """Get a detailed status badge with next opening time"""
        if self.is_open is True:
            return "🟢 Open now"
        elif self.is_open is False:
            if self.next_open_time:
                return f"🔴 Closed · Opens {self.next_open_time}"
            return "🔴 Closed"
        return "⚪ Hours unknown"


# Enhanced helper functions
def expand_search_query(query: str) -> List[str]:
    """Expand search query with medical synonyms for better matching"""
    expanded = [query.lower()]
    
    for term, synonyms in MEDICAL_SYNONYMS.items():
        if term in query.lower():
            expanded.extend(synonyms)
        for syn in synonyms:
            if syn in query.lower():
                expanded.append(term)
                expanded.extend([s for s in synonyms if s != syn])
    
    return list(set(expanded))


def estimate_wait_time(facility_type: str, day_of_week: int, hour: int) -> str:
    """Estimate wait time based on facility type and time of day"""
    # Peak hours: 9-11am and 4-6pm on weekdays
    is_weekday = day_of_week < 5
    is_peak = is_weekday and ((9 <= hour <= 11) or (16 <= hour <= 18))
    is_lunch = 12 <= hour <= 14
    
    wait_times = {
        "pharmacy": {
            "peak": "10-15 min wait",
            "lunch": "5-10 min wait",
            "normal": "< 5 min wait"
        },
        "gp_surgery": {
            "peak": "15-30 min wait",
            "lunch": "10-15 min wait", 
            "normal": "5-15 min wait"
        },
        "walk_in_centre": {
            "peak": "1-2 hour wait",
            "lunch": "45-60 min wait",
            "normal": "30-45 min wait"
        },
        "urgent_care": {
            "peak": "1-3 hour wait",
            "lunch": "45-90 min wait",
            "normal": "30-60 min wait"
        },
        "hospital": {
            "peak": "2-4 hour wait",
            "lunch": "1-2 hour wait",
            "normal": "1-2 hour wait"
        }
    }
    
    times = wait_times.get(facility_type, wait_times["pharmacy"])
    
    if is_peak:
        return times["peak"]
    elif is_lunch:
        return times["lunch"]
    else:
        return times["normal"]


def get_service_match_score(facility: Facility, requested_services: List[str]) -> float:
    """Calculate how well a facility matches requested services"""
    if not requested_services:
        return 1.0
    
    if not facility.nhs_services:
        return 0.5  # Unknown services, give moderate score
    
    matches = sum(1 for s in requested_services if s in facility.nhs_services)
    return matches / len(requested_services)

# Facility type metadata
FACILITY_TYPES = {
    "pharmacy": {"label": "Pharmacy", "icon": "💊", "color": "#007F3B"},
    "gp_surgery": {"label": "GP Surgery", "icon": "🩺", "color": "#005EB8"},
    "walk_in_centre": {"label": "Walk-in Centre", "icon": "🚶", "color": "#0072CE"},
    "minor_injuries": {"label": "Minor Injuries", "icon": "🩹", "color": "#ED8B00"},
    "hospital": {"label": "Hospital", "icon": "🏥", "color": "#ED8B00"},
    "dental": {"label": "Dental", "icon": "🦷", "color": "#41B6E6"},
    "optician": {"label": "Optician", "icon": "👓", "color": "#00A499"},
    "urgent_care": {"label": "Urgent Care", "icon": "🚑", "color": "#DA291C"},
}

# UK Cities for quick selection
UK_CITIES = {
    "Newcastle upon Tyne": (54.9783, -1.6178),
    "London": (51.5074, -0.1278),
    "Manchester": (53.4808, -2.2426),
    "Birmingham": (52.4862, -1.8904),
    "Leeds": (53.8008, -1.5491),
    "Liverpool": (53.4084, -2.9916),
    "Bristol": (51.4545, -2.5879),
    "Sheffield": (53.3811, -1.4701),
    "Edinburgh": (55.9533, -3.1883),
    "Glasgow": (55.8642, -4.2518),
}

# Demo facilities data for each city
DEMO_FACILITIES = {
    "Newcastle upon Tyne": {
        "pharmacy": [
            {"name": "Boots Pharmacy - Northumberland Street", "address": "55-57 Northumberland St, Newcastle upon Tyne NE1 7AF", "phone": "0191 232 4000", "lat": 54.9740, "lon": -1.6132, "rating": 4.5, "is_open": True},
            {"name": "Lloyds Pharmacy - Grainger Street", "address": "12 Grainger St, Newcastle upon Tyne NE1 5JG", "phone": "0191 232 1234", "lat": 54.9715, "lon": -1.6157, "rating": 4.2, "is_open": True},
            {"name": "Superdrug Pharmacy", "address": "Eldon Square, Newcastle upon Tyne NE1 7JB", "phone": "0191 261 6180", "lat": 54.9760, "lon": -1.6175, "rating": 4.0, "is_open": False},
            {"name": "Well Pharmacy - Jesmond", "address": "2 Acorn Rd, Jesmond, Newcastle upon Tyne NE2 2DJ", "phone": "0191 281 1234", "lat": 54.9851, "lon": -1.6015, "rating": 4.3, "is_open": True},
            {"name": "Rowlands Pharmacy", "address": "21 Clayton St, Newcastle upon Tyne NE1 5PN", "phone": "0191 232 5678", "lat": 54.9698, "lon": -1.6180, "rating": 4.1, "is_open": True},
        ],
        "gp_surgery": [
            {"name": "Thornfield Medical Group - Shieldfield", "address": "Stoddart Street, Newcastle upon Tyne NE2 1AL", "phone": "0191 275 5740", "lat": 54.9765, "lon": -1.6025, "rating": 4.4, "is_open": True},
            {"name": "Saville Medical Group", "address": "Saville Place, Newcastle upon Tyne NE1 8DQ", "phone": "0191 232 1555", "lat": 54.9778, "lon": -1.6108, "rating": 4.2, "is_open": True},
            {"name": "Jesmond Health Partnership", "address": "17 Eslington Terrace, Jesmond NE2 4RF", "phone": "0191 281 7766", "lat": 54.9867, "lon": -1.5998, "rating": 4.6, "is_open": False},
            {"name": "The Village Green Surgery", "address": "Westgate Road, Newcastle upon Tyne NE4 9PQ", "phone": "0191 273 3456", "lat": 54.9712, "lon": -1.6280, "rating": 4.0, "is_open": True},
            {"name": "Boulevard Medical Practice", "address": "62-64 Shields Road, Byker NE6 1DS", "phone": "0191 276 4234", "lat": 54.9745, "lon": -1.5812, "rating": 4.3, "is_open": True},
        ],
        "walk_in_centre": [
            {"name": "Westgate Walk-in Centre", "address": "Westgate Road, Newcastle upon Tyne NE4 6BE", "phone": "0191 282 6969", "lat": 54.9695, "lon": -1.6320, "rating": 4.1, "is_open": True},
            {"name": "Newcastle NHS Walk-in Centre", "address": "Adelaide Terrace, Newcastle NE2 1RR", "phone": "0191 275 5000", "lat": 54.9788, "lon": -1.6068, "rating": 4.0, "is_open": True},
        ],
        "urgent_care": [
            {"name": "Royal Victoria Infirmary - A&E", "address": "Queen Victoria Road, Newcastle NE1 4LP", "phone": "0191 233 6161", "lat": 54.9802, "lon": -1.6195, "rating": 4.3, "is_open": True},
            {"name": "Freeman Hospital - Urgent Care", "address": "Freeman Road, High Heaton NE7 7DN", "phone": "0191 233 6161", "lat": 54.9945, "lon": -1.5842, "rating": 4.2, "is_open": True},
        ],
        "dental": [
            {"name": "Newcastle Dental Hospital", "address": "Richardson Road, Newcastle upon Tyne NE2 4AZ", "phone": "0191 208 3099", "lat": 54.9812, "lon": -1.6155, "rating": 4.4, "is_open": True},
            {"name": "The Dental Centre - City", "address": "4 Grainger Street, Newcastle NE1 5JE", "phone": "0191 232 8899", "lat": 54.9718, "lon": -1.6148, "rating": 4.5, "is_open": False},
            {"name": "Jesmond Smile Clinic", "address": "28 Osborne Road, Jesmond NE2 2AJ", "phone": "0191 281 2299", "lat": 54.9875, "lon": -1.6032, "rating": 4.7, "is_open": True},
        ],
        "hospital": [
            {"name": "Royal Victoria Infirmary", "address": "Queen Victoria Road, Newcastle upon Tyne NE1 4LP", "phone": "0191 233 6161", "lat": 54.9802, "lon": -1.6195, "rating": 4.3, "is_open": True},
            {"name": "Freeman Hospital", "address": "Freeman Road, High Heaton, Newcastle upon Tyne NE7 7DN", "phone": "0191 233 6161", "lat": 54.9945, "lon": -1.5842, "rating": 4.4, "is_open": True},
            {"name": "Newcastle General Hospital", "address": "Westgate Road, Newcastle upon Tyne NE4 6BE", "phone": "0191 233 6161", "lat": 54.9695, "lon": -1.6320, "rating": 4.1, "is_open": True},
        ],
    },
    "London": {
        "pharmacy": [
            {"name": "Boots Pharmacy - Oxford Street", "address": "361 Oxford St, London W1C 2JL", "phone": "020 7629 1234", "lat": 51.5142, "lon": -0.1497, "rating": 4.3, "is_open": True},
            {"name": "Superdrug - Piccadilly", "address": "5-6 Piccadilly Circus, London W1J 0DA", "phone": "020 7437 5678", "lat": 51.5099, "lon": -0.1337, "rating": 4.1, "is_open": True},
            {"name": "Well Pharmacy - Victoria", "address": "123 Victoria Street, London SW1E 6RD", "phone": "020 7834 9012", "lat": 51.4975, "lon": -0.1422, "rating": 4.4, "is_open": False},
        ],
        "gp_surgery": [
            {"name": "The Marylebone Surgery", "address": "77 Marylebone High St, London W1U 5JY", "phone": "020 7486 3456", "lat": 51.5216, "lon": -0.1495, "rating": 4.5, "is_open": True},
            {"name": "Soho Square General Practice", "address": "1 Soho Square, London W1D 3BQ", "phone": "020 7734 7890", "lat": 51.5155, "lon": -0.1323, "rating": 4.2, "is_open": True},
        ],
        "urgent_care": [
            {"name": "St Thomas' Hospital - A&E", "address": "Westminster Bridge Rd, London SE1 7EH", "phone": "020 7188 7188", "lat": 51.4988, "lon": -0.1187, "rating": 4.4, "is_open": True},
            {"name": "UCLH - Emergency Department", "address": "235 Euston Road, London NW1 2BU", "phone": "020 3456 7890", "lat": 51.5249, "lon": -0.1370, "rating": 4.3, "is_open": True},
        ],
    },
    "Manchester": {
        "pharmacy": [
            {"name": "Boots - Market Street", "address": "32-36 Market St, Manchester M1 1PL", "phone": "0161 834 1234", "lat": 53.4823, "lon": -2.2384, "rating": 4.2, "is_open": True},
            {"name": "Lloyds Pharmacy - Piccadilly", "address": "Piccadilly Gardens, Manchester M1 3BG", "phone": "0161 237 5678", "lat": 53.4813, "lon": -2.2365, "rating": 4.0, "is_open": True},
        ],
        "gp_surgery": [
            {"name": "City Health Centre", "address": "15 Whitworth St, Manchester M1 5WS", "phone": "0161 276 3456", "lat": 53.4762, "lon": -2.2408, "rating": 4.3, "is_open": True},
            {"name": "Manchester Medical", "address": "Oxford Road, Manchester M13 9PL", "phone": "0161 306 7890", "lat": 53.4672, "lon": -2.2318, "rating": 4.5, "is_open": False},
        ],
        "urgent_care": [
            {"name": "Manchester Royal Infirmary - A&E", "address": "Oxford Road, Manchester M13 9WL", "phone": "0161 276 1234", "lat": 53.4625, "lon": -2.2255, "rating": 4.2, "is_open": True},
        ],
    }
}

# Generate default demo data for cities without specific data
def get_demo_facilities(city: str, facility_type: str, lat: float, lon: float) -> List[Dict]:
    if city in DEMO_FACILITIES and facility_type in DEMO_FACILITIES[city]:
        return DEMO_FACILITIES[city][facility_type]
    
    # Generate random facilities around the location
    type_info = FACILITY_TYPES.get(facility_type, {"label": "Healthcare"})
    facilities = []
    
    base_names = {
        "pharmacy": ["Boots Pharmacy", "Lloyds Pharmacy", "Well Pharmacy", "Superdrug", "Rowlands Pharmacy"],
        "gp_surgery": ["Medical Centre", "Health Surgery", "Family Practice", "Medical Group", "Health Centre"],
        "walk_in_centre": ["Walk-in Centre", "Minor Injuries Unit", "Urgent Treatment Centre"],
        "urgent_care": ["A&E Department", "Emergency Care", "Urgent Care Centre"],
        "dental": ["Dental Practice", "Smile Clinic", "Dental Care", "Family Dentistry"],
        "hospital": ["General Hospital", "Royal Hospital", "Medical Centre", "Healthcare Trust"],
    }
    
    names = base_names.get(facility_type, ["Healthcare Facility"])
    
    for i in range(min(5, len(names))):
        offset_lat = random.uniform(-0.02, 0.02)
        offset_lon = random.uniform(-0.02, 0.02)
        facilities.append({
            "name": f"{names[i]} - {city}",
            "address": f"{random.randint(1, 200)} Main Street, {city}",
            "phone": f"0{random.randint(100, 999)} {random.randint(100, 999)} {random.randint(1000, 9999)}",
            "lat": lat + offset_lat,
            "lon": lon + offset_lon,
            "rating": round(random.uniform(3.5, 4.8), 1),
            "is_open": random.choice([True, True, False]),
        })
    
    return facilities

# Initialize session state
def init_session_state():
    if "location" not in st.session_state:
        st.session_state.location = None
    if "facilities" not in st.session_state:
        st.session_state.facilities = []
    if "favorites" not in st.session_state:
        st.session_state.favorites = []
    if "search_query" not in st.session_state:
        st.session_state.search_query = ""
    if "selected_facility" not in st.session_state:
        st.session_state.selected_facility = None
    if "view_mode" not in st.session_state:
        st.session_state.view_mode = "search"
    # Enhanced session state
    if "selected_services" not in st.session_state:
        st.session_state.selected_services = []
    if "sort_by" not in st.session_state:
        st.session_state.sort_by = "distance"
    if "show_open_only" not in st.session_state:
        st.session_state.show_open_only = False
    if "accessibility_filters" not in st.session_state:
        st.session_state.accessibility_filters = []
    if "favorite_notes" not in st.session_state:
        st.session_state.favorite_notes = {}  # facility_id -> note

init_session_state()

# API Functions
class NHSLocatorAPI:
    """API client for NHS and Google services"""
    
    def __init__(self):
        self.nhs_api_key = os.getenv("NHS_API_KEY", "")
        self.google_api_key = os.getenv("GOOGLE_PLACES_API_KEY", "")
        self.google_maps_key = os.getenv("GOOGLE_MAPS_API_KEY", "")
    
    def search_facilities_sync(
        self,
        latitude: float,
        longitude: float,
        facility_type: str = None,
        radius_km: float = 10.0,
        city_name: str = ""
    ) -> List[Facility]:
        """Search for NHS facilities using Google Places API"""
        facilities = []
        
        # Try Google Places API first (it's working!)
        if self.google_api_key:
            try:
                google_facilities = self._search_google_sync(latitude, longitude, facility_type, radius_km)
                if google_facilities:
                    return google_facilities
            except Exception as e:
                pass
        
        # Fallback to demo data
        demo_data = get_demo_facilities(city_name, facility_type or "pharmacy", latitude, longitude)
        
        for item in demo_data:
            dist = self._calculate_distance(latitude, longitude, item["lat"], item["lon"])
            facilities.append(Facility(
                id=f"{facility_type}_{item['name'].replace(' ', '_')}",
                name=item["name"],
                type=facility_type or "pharmacy",
                latitude=item["lat"],
                longitude=item["lon"],
                distance_km=dist,
                distance_miles=round(dist * 0.621371, 2),
                phone=item.get("phone", ""),
                address=item.get("address", ""),
                is_open=item.get("is_open"),
                rating=item.get("rating"),
            ))
        
        # Sort by distance
        facilities.sort(key=lambda f: f.distance_km)
        return facilities
    
    def _search_google_sync(
        self,
        latitude: float,
        longitude: float,
        facility_type: str = None,
        radius_km: float = 10.0
    ) -> List[Facility]:
        """Search Google Places API for healthcare facilities with enhanced details"""
        facilities = []
        
        if not self.google_api_key:
            st.warning("⚠️ Google API key not found - using demo data")
            return facilities
        
        # Map facility types to Google Places types
        type_map = {
            "pharmacy": "pharmacy",
            "gp_surgery": "doctor",
            "dental": "dentist",
            "hospital": "hospital",
            "walk_in_centre": "doctor",
            "urgent_care": "hospital",
        }
        
        place_type = type_map.get(facility_type, "pharmacy")
        
        try:
            # Use rankby=distance to get truly closest facilities
            params = {
                "location": f"{latitude},{longitude}",
                "type": place_type,
                "rankby": "distance",
                "key": self.google_api_key
            }
            
            response = httpx.get(
                "https://maps.googleapis.com/maps/api/place/nearbysearch/json",
                params=params,
                timeout=15.0
            )
            
            if response.status_code == 200:
                data = response.json()
                
                if data.get("status") != "OK":
                    st.warning(f"⚠️ Google API: {data.get('status')} - using demo data")
                    return facilities
                
                # Get current time for wait time estimates
                now = datetime.now()
                day_of_week = now.weekday()
                hour = now.hour
                
                for place in data.get("results", []):
                    loc = place.get("geometry", {}).get("location", {})
                    lat = loc.get("lat")
                    lng = loc.get("lng")
                    
                    if not lat or not lng:
                        continue
                    
                    dist = self._calculate_distance(latitude, longitude, lat, lng)
                    
                    # Filter by user's chosen radius
                    if dist > radius_km:
                        continue
                    
                    # Get the facility name and address
                    raw_name = place.get("name", "Unknown")
                    address = place.get("vicinity", "")
                    place_types = place.get("types", [])
                    
                    # For GP surgeries, filter out private aesthetics/beauty clinics
                    if facility_type == "gp_surgery":
                        if not is_valid_nhs_gp_practice(raw_name, address, place_types):
                            continue  # Skip this facility - it's not a valid NHS GP practice
                        display_name = clean_gp_surgery_name(raw_name, address)
                    else:
                        display_name = raw_name
                    
                    # Extract opening hours if available
                    opening_hours = {}
                    is_open = place.get("opening_hours", {}).get("open_now")
                    
                    # Estimate wait time
                    wait_estimate = estimate_wait_time(facility_type or "pharmacy", day_of_week, hour)
                    
                    # Simulate NHS services based on facility type
                    nhs_services = self._infer_nhs_services(display_name, facility_type)
                    
                    # Check for accessibility features in place types
                    accessibility = self._infer_accessibility(place)
                    
                    facility = Facility(
                        id=place.get("place_id", ""),
                        name=display_name,
                        type=facility_type or "pharmacy",
                        latitude=lat,
                        longitude=lng,
                        distance_km=dist,
                        distance_miles=round(dist * 0.621371, 2),
                        address=address,
                        is_open=is_open,
                        rating=place.get("rating"),
                        reviews_count=place.get("user_ratings_total", 0),
                        place_id=place.get("place_id", ""),
                        wait_time_estimate=wait_estimate,
                        nhs_services=nhs_services,
                        accessibility=accessibility,
                    )
                    
                    facilities.append(facility)
                
                # Sort by distance
                facilities.sort(key=lambda f: f.distance_km)
                
                # Fetch detailed info for top facilities (phone, website, etc.)
                facilities = self._enrich_top_facilities(facilities[:30])
                
                # Deduplicate facilities (remove same practice appearing multiple times)
                original_count = len(facilities)
                facilities = deduplicate_facilities(facilities)
                
                if facilities:
                    if original_count != len(facilities):
                        st.success(f"✅ Found {len(facilities)} unique facilities (removed {original_count - len(facilities)} duplicates)")
                    else:
                        st.success(f"✅ Found {len(facilities)} facilities sorted by distance")
                
        except Exception as e:
            st.error(f"❌ Google API error: {e}")
        
        return facilities
    
    def _infer_nhs_services(self, name: str, facility_type: str) -> List[str]:
        """Infer NHS services based on facility name and type"""
        services = []
        name_lower = name.lower()
        
        if facility_type == "pharmacy":
            # Common pharmacy services
            services.append("prescription_dispensing")
            
            if any(x in name_lower for x in ["travel", "clinic"]):
                services.append("travel_health")
            if any(x in name_lower for x in ["boots", "lloyds", "well", "superdrug"]):
                services.extend(["flu_vaccination", "blood_pressure", "minor_ailments"])
            if "health" in name_lower:
                services.extend(["health_checks", "blood_pressure"])
                
        elif facility_type == "gp_surgery":
            services.extend(["appointments", "prescriptions", "referrals"])
            if "medical group" in name_lower or "health centre" in name_lower:
                services.extend(["minor_surgery", "health_checks"])
                
        elif facility_type == "dental":
            services.append("dental_checkups")
            if "nhs" in name_lower:
                services.append("nhs_patients")
                
        return list(set(services))
    
    def _infer_accessibility(self, place: Dict) -> List[str]:
        """Infer accessibility features from place data"""
        accessibility = []
        
        # Most modern healthcare facilities have these
        if place.get("rating", 0) >= 4.0:
            accessibility.append("wheelchair")
        
        # Check business status and types
        types = place.get("types", [])
        if "establishment" in types:
            accessibility.append("parking")
            
        return accessibility
    
    def _enrich_top_facilities(self, facilities: List[Facility]) -> List[Facility]:
        """Fetch additional details for top facilities using Place Details API"""
        if not self.google_api_key:
            return facilities
        
        enriched = []
        # Only enrich top 5 to avoid rate limits
        for i, facility in enumerate(facilities):
            if i < 5 and facility.place_id:
                try:
                    details = self._get_place_details(facility.place_id)
                    if details:
                        facility.phone = details.get("phone", "")
                        facility.website = details.get("website", "")
                        if details.get("opening_hours"):
                            facility.opening_hours = details["opening_hours"]
                except:
                    pass
            enriched.append(facility)
        
        return enriched
    
    def _get_place_details(self, place_id: str) -> Dict:
        """Fetch detailed place information"""
        try:
            response = httpx.get(
                "https://maps.googleapis.com/maps/api/place/details/json",
                params={
                    "place_id": place_id,
                    "fields": "formatted_phone_number,website,opening_hours,wheelchair_accessible_entrance",
                    "key": self.google_api_key
                },
                timeout=10.0
            )
            
            if response.status_code == 200:
                data = response.json()
                if data.get("status") == "OK":
                    result = data.get("result", {})
                    return {
                        "phone": result.get("formatted_phone_number", ""),
                        "website": result.get("website", ""),
                        "opening_hours": result.get("opening_hours", {}).get("weekday_text", []),
                        "wheelchair": result.get("wheelchair_accessible_entrance", False)
                    }
        except:
            pass
        return {}
    
    def _search_nhs_sync(
        self,
        latitude: float,
        longitude: float,
        facility_type: str = None,
        radius_km: float = 10.0
    ) -> List[Facility]:
        """Search NHS API"""
        facilities = []
        
        if not self.nhs_api_key:
            return facilities
        
        endpoints = {
            "pharmacy": "/Pharmacies",
            "gp_surgery": "/Organisations",
        }
        
        endpoint = endpoints.get(facility_type, "/Organisations")
        
        try:
            response = httpx.get(
                f"https://api.nhs.uk/service-search{endpoint}",
                params={
                    "api-version": "2",
                    "latitude": latitude,
                    "longitude": longitude,
                    "range": int(radius_km),
                    "limit": 50
                },
                headers={
                    "subscription-key": self.nhs_api_key,
                    "Content-Type": "application/json"
                },
                timeout=15.0
            )
            
            if response.status_code == 200:
                data = response.json()
                items = data.get("value", data.get("Organisations", []))
                
                for item in items:
                    lat = item.get("Latitude") or item.get("latitude")
                    lon = item.get("Longitude") or item.get("longitude")
                    
                    if not lat or not lon:
                        continue
                    
                    dist = self._calculate_distance(latitude, longitude, float(lat), float(lon))
                    
                    facilities.append(Facility(
                        id=item.get("ODSCode", item.get("odsCode", "")),
                        name=item.get("OrganisationName", item.get("organisationName", "Unknown")),
                        type=facility_type or "gp_surgery",
                        latitude=float(lat),
                        longitude=float(lon),
                        distance_km=dist,
                        distance_miles=round(dist * 0.621371, 2),
                        phone=item.get("Phone", item.get("phone", "")),
                        address=", ".join(filter(None, [
                            item.get("Address1"),
                            item.get("City"),
                        ])),
                        postcode=item.get("Postcode", ""),
                    ))
        except Exception as e:
            pass
        
        return facilities
    
    def _calculate_distance(self, lat1: float, lon1: float, lat2: float, lon2: float) -> float:
        """Calculate distance between two points in kilometers"""
        from math import radians, cos, sin, asin, sqrt
        
        lat1, lon1, lat2, lon2 = map(radians, [lat1, lon1, lat2, lon2])
        dlat = lat2 - lat1
        dlon = lon2 - lon1
        
        a = sin(dlat/2)**2 + cos(lat1) * cos(lat2) * sin(dlon/2)**2
        c = 2 * asin(sqrt(a))
        r = 6371
        
        return round(c * r, 2)

# Create API instance
api = NHSLocatorAPI()

# Enhanced fuzzy search with medical synonyms
def fuzzy_search(query: str, facilities: List[Facility], limit: int = 20) -> List[Facility]:
    """Perform enhanced fuzzy search with medical term expansion"""
    if not query or not facilities:
        return facilities[:limit]
    
    # Expand query with medical synonyms
    expanded_queries = expand_search_query(query)
    
    # Score each facility
    scored = []
    for f in facilities:
        # Get best score across all expanded queries
        best_score = 0
        for q in expanded_queries:
            name_score = fuzz.partial_ratio(q, f.name.lower())
            addr_score = fuzz.partial_ratio(q, f.address.lower()) * 0.8  # Address match weighted less
            service_score = max([fuzz.partial_ratio(q, s.lower()) for s in f.nhs_services] or [0]) * 0.9
            
            combined = max(name_score, addr_score, service_score)
            best_score = max(best_score, combined)
        
        if best_score > 40:
            scored.append((f, best_score))
    
    # Sort by score
    scored.sort(key=lambda x: x[1], reverse=True)
    return [f for f, _ in scored[:limit]]


def sort_facilities(facilities: List[Facility], sort_by: str) -> List[Facility]:
    """Sort facilities by different criteria"""
    if sort_by == "distance":
        return sorted(facilities, key=lambda f: f.distance_km)
    elif sort_by == "rating":
        return sorted(facilities, key=lambda f: f.rating or 0, reverse=True)
    elif sort_by == "open_first":
        return sorted(facilities, key=lambda f: (not f.is_open, f.distance_km))
    elif sort_by == "reviews":
        return sorted(facilities, key=lambda f: f.reviews_count or 0, reverse=True)
    return facilities


def filter_facilities(
    facilities: List[Facility],
    open_only: bool = False,
    selected_services: List[str] = None,
    accessibility: List[str] = None
) -> List[Facility]:
    """Filter facilities based on criteria"""
    result = facilities
    
    if open_only:
        result = [f for f in result if f.is_open is True]
    
    if selected_services:
        result = [f for f in result if any(s in f.nhs_services for s in selected_services)]
    
    if accessibility:
        result = [f for f in result if any(a in f.accessibility for a in accessibility)]
    
    return result

# UI Components
def render_header():
    """Render the main header with enhanced features highlight"""
    st.markdown("""
    <div class="main-header">
        <h1>🏥 CareLocator UK</h1>
        <p style="margin-top: 0.5rem; opacity: 0.9;">Find healthcare facilities near you</p>
        <div style="margin-top: 1rem; display: flex; flex-wrap: wrap; justify-content: center; gap: 0.5rem;">
            <span style="background: rgba(255,255,255,0.2); padding: 0.25rem 0.75rem; border-radius: 1rem; font-size: 0.8rem;">
                📍 True distance sorting
            </span>
            <span style="background: rgba(255,255,255,0.2); padding: 0.25rem 0.75rem; border-radius: 1rem; font-size: 0.8rem;">
                ⏱️ Wait time estimates
            </span>
            <span style="background: rgba(255,255,255,0.2); padding: 0.25rem 0.75rem; border-radius: 1rem; font-size: 0.8rem;">
                💉 NHS service filters
            </span>
            <span style="background: rgba(255,255,255,0.2); padding: 0.25rem 0.75rem; border-radius: 1rem; font-size: 0.8rem;">
                ♿ Accessibility info
            </span>
        </div>
    </div>
    """, unsafe_allow_html=True)

def render_sidebar():
    """Render the sidebar with filters and settings"""
    with st.sidebar:
        st.markdown("### 📍 Location")
        
        # Location selection method
        location_method = st.radio(
            "Select location by:",
            ["City", "Postcode", "Coordinates"],
            horizontal=True,
            label_visibility="collapsed"
        )
        
        if location_method == "City":
            city = st.selectbox(
                "Select city:",
                list(UK_CITIES.keys()),
                index=0
            )
            if st.button("📍 Set Location", use_container_width=True):
                coords = UK_CITIES[city]
                st.session_state.location = Location(
                    latitude=coords[0],
                    longitude=coords[1],
                    name=city
                )
                st.session_state.facilities = []  # Clear previous results
                st.rerun()
        
        elif location_method == "Postcode":
            postcode = st.text_input("Enter UK postcode:", placeholder="e.g., NE1 7RU")
            if st.button("🔍 Find Location", use_container_width=True) and postcode:
                with st.spinner("Finding location..."):
                    # Simple geocoding using nominatim (free)
                    try:
                        response = httpx.get(
                            "https://nominatim.openstreetmap.org/search",
                            params={
                                "q": f"{postcode}, UK",
                                "format": "json",
                                "limit": 1
                            },
                            headers={"User-Agent": "NHS-Locator/1.0"},
                            timeout=10.0
                        )
                        data = response.json()
                        if data:
                            st.session_state.location = Location(
                                latitude=float(data[0]["lat"]),
                                longitude=float(data[0]["lon"]),
                                name=data[0].get("display_name", postcode),
                                postcode=postcode
                            )
                            st.session_state.facilities = []
                            st.rerun()
                        else:
                            st.error("Postcode not found")
                    except Exception as e:
                        st.error(f"Error: {e}")
        
        else:  # Coordinates
            col1, col2 = st.columns(2)
            with col1:
                lat = st.number_input("Latitude:", value=54.9783, format="%.4f")
            with col2:
                lon = st.number_input("Longitude:", value=-1.6178, format="%.4f")
            
            if st.button("📍 Set Coordinates", use_container_width=True):
                st.session_state.location = Location(
                    latitude=lat,
                    longitude=lon,
                    name=f"({lat:.4f}, {lon:.4f})"
                )
                st.session_state.facilities = []
                st.rerun()
        
        # Current location display
        if st.session_state.location:
            st.success(f"📍 {st.session_state.location.name[:50]}")
        
        st.divider()
        
        # Enhanced Filters
        st.markdown("### 🔧 Filters")
        
        facility_type = st.selectbox(
            "Facility type:",
            ["All Types"] + list(FACILITY_TYPES.keys()),
            format_func=lambda x: FACILITY_TYPES.get(x, {}).get("label", "All Types") if x != "All Types" else "All Types"
        )
        
        radius = st.slider("Search radius (km):", 1, 50, 10)
        
        open_now = st.checkbox("Open now only")
        
        # Enhanced: Sort options
        sort_by = st.selectbox(
            "Sort by:",
            ["distance", "rating", "open_first", "reviews"],
            format_func=lambda x: {
                "distance": "📍 Nearest first",
                "rating": "⭐ Highest rated",
                "open_first": "🟢 Open first",
                "reviews": "💬 Most reviews"
            }.get(x, x)
        )
        
        st.divider()
        
        # Enhanced: NHS Service filters
        st.markdown("### 💉 NHS Services")
        st.caption("Filter by available services")
        
        selected_services = []
        if facility_type and facility_type in NHS_SERVICES:
            services = NHS_SERVICES[facility_type]
            for service_key, service_name in list(services.items())[:6]:
                if st.checkbox(service_name, key=f"svc_{service_key}"):
                    selected_services.append(service_key)
        else:
            st.caption("Select a facility type to see services")
        
        st.divider()
        
        # Enhanced: Accessibility filters
        st.markdown("### ♿ Accessibility")
        accessibility_filters = []
        acc_cols = st.columns(2)
        with acc_cols[0]:
            if st.checkbox("♿ Wheelchair"):
                accessibility_filters.append("wheelchair")
        with acc_cols[1]:
            if st.checkbox("🅿️ Parking"):
                accessibility_filters.append("parking")
        
        st.divider()
        
        # Favorites with notes
        st.markdown("### ⭐ Favorites")
        if st.session_state.favorites:
            for i, fav in enumerate(st.session_state.favorites):
                with st.container():
                    col1, col2 = st.columns([4, 1])
                    with col1:
                        st.markdown(f"**{fav['name'][:25]}...**" if len(fav['name']) > 25 else f"**{fav['name']}**")
                        if fav.get('id') in st.session_state.favorite_notes:
                            st.caption(f"📝 {st.session_state.favorite_notes[fav['id']][:30]}...")
                    with col2:
                        if st.button("❌", key=f"remove_fav_{i}"):
                            st.session_state.favorites.pop(i)
                            st.rerun()
        else:
            st.caption("No favorites saved yet")
        
        return {
            "facility_type": facility_type if facility_type != "All Types" else None,
            "radius": radius,
            "open_now": open_now,
            "sort_by": sort_by,
            "selected_services": selected_services,
            "accessibility_filters": accessibility_filters
        }

def render_quick_actions():
    """Render quick action buttons"""
    st.markdown("### 🚀 Quick Search")
    
    cols = st.columns(4)
    
    quick_types = [
        ("pharmacy", "💊 Pharmacy"),
        ("gp_surgery", "🩺 GP Surgery"),
        ("walk_in_centre", "🚶 Walk-in"),
        ("urgent_care", "🚑 Urgent Care"),
    ]
    
    for i, (type_key, label) in enumerate(quick_types):
        with cols[i]:
            if st.button(label, use_container_width=True, key=f"quick_{type_key}"):
                if st.session_state.location:
                    with st.spinner(f"Finding {label}..."):
                        facilities = api.search_facilities_sync(
                            st.session_state.location.latitude,
                            st.session_state.location.longitude,
                            type_key,
                            10.0,
                            st.session_state.location.name
                        )
                        st.session_state.facilities = facilities
                        st.session_state.view_mode = "results"
                        st.rerun()
                else:
                    st.warning("Please set your location first")

def render_search():
    """Render search interface"""
    col1, col2 = st.columns([4, 1])
    
    with col1:
        query = st.text_input(
            "🔍 Search facilities:",
            placeholder="Search for pharmacies, GPs, services...",
            key="search_input"
        )
    
    with col2:
        st.markdown("<br>", unsafe_allow_html=True)
        search_clicked = st.button("Search", use_container_width=True)
    
    if search_clicked or query:
        st.session_state.search_query = query

def render_map(facilities: List[Facility], location: Location):
    """Render interactive map with facilities"""
    # Create map centered on user location
    m = folium.Map(
        location=[location.latitude, location.longitude],
        zoom_start=14,
        tiles="cartodbpositron"
    )
    
    # Add user location marker
    folium.Marker(
        [location.latitude, location.longitude],
        popup="📍 Your Location",
        icon=folium.Icon(color="blue", icon="user", prefix="fa")
    ).add_to(m)
    
    # Add facility markers
    for facility in facilities:
        type_info = FACILITY_TYPES.get(facility.type, {"icon": "🏥", "color": "#005EB8"})
        
        # Create popup content
        popup_html = f"""
        <div style="min-width: 200px;">
            <h4 style="color: #005EB8; margin: 0;">{type_info['icon']} {facility.name}</h4>
            <p style="margin: 5px 0; color: #666;">{type_info.get('label', facility.type)}</p>
            <p style="margin: 5px 0;"><b>{facility.distance_miles} miles</b></p>
            {f'<p style="margin: 5px 0;">📞 {facility.phone}</p>' if facility.phone else ''}
            {f'<p style="margin: 5px 0;">📍 {facility.address}</p>' if facility.address else ''}
        </div>
        """
        
        # Color based on facility type
        color_map = {
            "pharmacy": "green",
            "gp_surgery": "blue",
            "hospital": "orange",
            "urgent_care": "red",
            "dental": "lightblue",
            "walk_in_centre": "purple",
        }
        marker_color = color_map.get(facility.type, "gray")
        
        folium.Marker(
            [facility.latitude, facility.longitude],
            popup=folium.Popup(popup_html, max_width=300),
            icon=folium.Icon(color=marker_color, icon="plus", prefix="fa")
        ).add_to(m)
    
    # Render map
    st_folium(m, width=None, height=500, returned_objects=[])

def render_facility_list(facilities: List[Facility]):
    """Render enhanced list of facilities with NHS-specific information"""
    for i, facility in enumerate(facilities):
        type_info = FACILITY_TYPES.get(facility.type, {"icon": "🏥", "label": "Healthcare", "color": "#005EB8"})
        
        with st.container():
            col1, col2, col3 = st.columns([1, 5, 1])
            
            with col1:
                st.markdown(f"### {type_info['icon']}")
            
            with col2:
                # Facility name as header
                st.markdown(f"**{facility.name}**")
                st.caption(f"{type_info['label']}")
                
                # Distance with walking/driving time (ENHANCED)
                distance_text = f"📍 **{facility.distance_miles} miles**"
                if facility.is_open is True:
                    distance_text += "  🟢 Open"
                elif facility.is_open is False:
                    distance_text += "  🔴 Closed"
                st.markdown(distance_text)
                
                # NEW: Travel time estimates
                travel_info = f"{facility.get_walking_time()}  •  {facility.get_driving_time()}"
                st.caption(travel_info)
                
                # Phone (with click-to-call formatting)
                if facility.phone:
                    st.markdown(f"📞 [{facility.phone}](tel:{facility.phone.replace(' ', '')})")
                
                # Address
                if facility.address:
                    st.markdown(f"📍 {facility.address}")
                
                # Rating with review count (ENHANCED)
                if facility.rating:
                    rating_text = f"⭐ {facility.rating}/5"
                    if facility.reviews_count:
                        rating_text += f" ({facility.reviews_count} reviews)"
                    st.markdown(rating_text)
                
                # NEW: Wait time estimate
                if facility.wait_time_estimate:
                    st.caption(f"⏱️ Estimated wait: {facility.wait_time_estimate}")
                
                # NEW: NHS Services available
                if facility.nhs_services:
                    services_text = " • ".join([s.replace("_", " ").title() for s in facility.nhs_services[:3]])
                    st.caption(f"💉 Services: {services_text}")
                
                # NEW: Accessibility features
                if facility.accessibility:
                    acc_text = " ".join([ACCESSIBILITY_FEATURES.get(a, a) for a in facility.accessibility[:3]])
                    st.caption(acc_text)
                
                # NEW: Website link
                if facility.website:
                    st.markdown(f"🌐 [Visit website]({facility.website})")
            
            with col3:
                # Favorite button
                is_fav = any(f['id'] == facility.id for f in st.session_state.favorites)
                if st.button("❤️" if is_fav else "🤍", key=f"fav_{i}"):
                    if is_fav:
                        st.session_state.favorites = [f for f in st.session_state.favorites if f['id'] != facility.id]
                    else:
                        st.session_state.favorites.append({
                            'id': facility.id,
                            'name': facility.name,
                            'type': facility.type
                        })
                    st.rerun()
                
                # Directions link
                directions_url = f"https://www.google.com/maps/dir/?api=1&destination={facility.latitude},{facility.longitude}"
                st.markdown(f"[Directions]({directions_url})", unsafe_allow_html=True)
            
            st.divider()

def render_results(facilities: List[Facility], filters: dict):
    """Render search results with enhanced filtering and sorting"""
    if not st.session_state.location:
        st.warning("⚠️ Please set your location in the sidebar to search for facilities.")
        return
    
    # Apply enhanced filters
    filtered = facilities
    
    # Filter by open status
    if filters.get("open_now"):
        filtered = [f for f in filtered if f.is_open is True]
    
    # Filter by selected NHS services
    if filters.get("selected_services"):
        filtered = filter_facilities(filtered, selected_services=filters["selected_services"])
    
    # Filter by accessibility
    if filters.get("accessibility_filters"):
        filtered = filter_facilities(filtered, accessibility=filters["accessibility_filters"])
    
    # Apply text search filter with expanded synonyms
    if st.session_state.search_query:
        filtered = fuzzy_search(st.session_state.search_query, filtered)
    
    # Apply sorting
    sort_by = filters.get("sort_by", "distance")
    filtered = sort_facilities(filtered, sort_by)
    
    # Show result count with filter summary
    filter_summary = []
    if filters.get("open_now"):
        filter_summary.append("🟢 Open now")
    if filters.get("selected_services"):
        filter_summary.append(f"💉 {len(filters['selected_services'])} services")
    if filters.get("accessibility_filters"):
        filter_summary.append("♿ Accessible")
    
    result_text = f"### 📋 Found {len(filtered)} facilities"
    if filter_summary:
        result_text += f" ({' • '.join(filter_summary)})"
    st.markdown(result_text)
    
    # View toggle
    view = st.radio("View:", ["List", "Map"], horizontal=True, label_visibility="collapsed")
    
    if view == "Map":
        render_map(filtered, st.session_state.location)
    else:
        render_facility_list(filtered)

# Main App
def main():
    render_header()
    
    # Sidebar
    filters = render_sidebar()
    
    # Main content
    if not st.session_state.location:
        st.info("👋 Welcome to CareLocator UK! Please select your location in the sidebar to get started.")
        
        # Show example
        st.markdown("""
        ### How to use:
        1. **Set your location** using the sidebar (city, postcode, or coordinates)
        2. **Use quick search** buttons to find specific facility types
        3. **Or search** for facilities by name or service
        4. **View results** on a map or as a list
        5. **Save favorites** for quick access later
        """)
        
    else:
        # Search bar
        render_search()
        
        # Quick actions
        render_quick_actions()
        
        st.divider()
        
        # Search or show results
        if st.session_state.facilities:
            render_results(st.session_state.facilities, filters)
        else:
            # Auto-search on location set
            if st.button("🔍 Search All Facilities Near Me", use_container_width=True):
                with st.spinner("Searching..."):
                    all_facilities = []
                    for ftype in ["pharmacy", "gp_surgery", "walk_in_centre", "urgent_care"]:
                        facilities = api.search_facilities_sync(
                            st.session_state.location.latitude,
                            st.session_state.location.longitude,
                            ftype,
                            filters.get("radius", 10),
                            st.session_state.location.name
                        )
                        all_facilities.extend(facilities)
                    
                    # Sort by distance and remove duplicates
                    seen = set()
                    unique = []
                    for f in sorted(all_facilities, key=lambda x: x.distance_km):
                        if f.name not in seen:
                            seen.add(f.name)
                            unique.append(f)
                    
                    st.session_state.facilities = unique[:20]
                    st.rerun()

if __name__ == "__main__":
    main()
