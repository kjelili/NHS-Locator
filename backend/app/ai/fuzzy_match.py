"""
Fuzzy Matching Service
Handles typo-tolerant matching for facility names and services
"""
from typing import List, Tuple, Optional, Dict, Any
from rapidfuzz import fuzz, process
from functools import lru_cache


class FuzzyMatcher:
    """Service for fuzzy string matching"""
    
    def __init__(self):
        self.min_score = 60  # Minimum match score (0-100)
        
        # Common healthcare facility names for matching
        self.known_facilities = [
            "Boots Pharmacy",
            "Lloyds Pharmacy",
            "Well Pharmacy",
            "Superdrug Pharmacy",
            "Rowlands Pharmacy",
            "Day Lewis Pharmacy",
            "Tesco Pharmacy",
            "Asda Pharmacy",
            "Morrisons Pharmacy",
            "Sainsburys Pharmacy",
        ]
        
        # Common services for matching
        self.known_services = [
            "prescription collection",
            "flu vaccination",
            "covid vaccination",
            "blood pressure check",
            "blood test",
            "minor ailments",
            "emergency contraception",
            "travel vaccinations",
            "smoking cessation",
            "medicine review",
            "new patient registration",
            "24 hour service",
            "late night opening",
            "weekend opening",
            "electronic prescriptions",
            "repeat prescriptions",
        ]
        
        # Common spelling mistakes mapping
        self.corrections = {
            "pharmcy": "pharmacy",
            "pharamcy": "pharmacy",
            "farmacy": "pharmacy",
            "pharamacy": "pharmacy",
            "docters": "doctors",
            "docter": "doctor",
            "surgey": "surgery",
            "surgury": "surgery",
            "vacciantion": "vaccination",
            "vacination": "vaccination",
            "perscription": "prescription",
            "prescritpion": "prescription",
            "dentis": "dentist",
            "optition": "optician",
            "optican": "optician",
            "hospitl": "hospital",
            "hosptial": "hospital",
            "clnic": "clinic",
            "cetre": "centre",
            "centr": "centre",
        }
    
    def correct_query(self, query: str) -> str:
        """
        Correct common spelling mistakes in a query
        """
        words = query.lower().split()
        corrected = []
        
        for word in words:
            # Check direct corrections
            if word in self.corrections:
                corrected.append(self.corrections[word])
            else:
                # Try fuzzy match against corrections keys
                match = process.extractOne(
                    word,
                    self.corrections.keys(),
                    scorer=fuzz.ratio,
                    score_cutoff=80
                )
                if match:
                    corrected.append(self.corrections[match[0]])
                else:
                    corrected.append(word)
        
        return " ".join(corrected)
    
    def match_facility_name(
        self,
        query: str,
        candidates: List[str],
        limit: int = 10
    ) -> List[Tuple[str, float]]:
        """
        Find the best matching facility names
        
        Args:
            query: Search query
            candidates: List of facility names to search
            limit: Maximum number of results
            
        Returns:
            List of (name, score) tuples sorted by score
        """
        if not candidates:
            return []
        
        # Use token_set_ratio for facility names (handles word order differences)
        results = process.extract(
            query.lower(),
            [c.lower() for c in candidates],
            scorer=fuzz.token_set_ratio,
            limit=limit,
            score_cutoff=self.min_score
        )
        
        # Map back to original case
        name_map = {c.lower(): c for c in candidates}
        return [(name_map.get(r[0], r[0]), r[1] / 100.0) for r in results]
    
    def match_service(
        self,
        query: str,
        services: Optional[List[str]] = None,
        limit: int = 5
    ) -> List[Tuple[str, float]]:
        """
        Match query against known services
        """
        service_list = services or self.known_services
        
        results = process.extract(
            query.lower(),
            [s.lower() for s in service_list],
            scorer=fuzz.token_set_ratio,
            limit=limit,
            score_cutoff=self.min_score
        )
        
        return [(r[0], r[1] / 100.0) for r in results]
    
    def suggest_completions(
        self,
        partial: str,
        candidates: List[str],
        limit: int = 5
    ) -> List[str]:
        """
        Suggest completions for partial input (autocomplete)
        """
        if not partial or not candidates:
            return []
        
        partial_lower = partial.lower()
        
        # First, try prefix matching
        prefix_matches = [
            c for c in candidates
            if c.lower().startswith(partial_lower)
        ]
        
        if len(prefix_matches) >= limit:
            return prefix_matches[:limit]
        
        # Then fuzzy match for remaining slots
        fuzzy_results = process.extract(
            partial_lower,
            [c.lower() for c in candidates if c not in prefix_matches],
            scorer=fuzz.partial_ratio,
            limit=limit - len(prefix_matches),
            score_cutoff=70
        )
        
        # Combine results
        name_map = {c.lower(): c for c in candidates}
        fuzzy_matches = [name_map.get(r[0], r[0]) for r in fuzzy_results]
        
        return prefix_matches + fuzzy_matches
    
    def extract_facility_type(self, query: str) -> Optional[str]:
        """
        Extract facility type from a natural language query
        """
        query_lower = query.lower()
        
        type_keywords = {
            "pharmacy": ["pharmacy", "chemist", "pharmacist", "prescription", "medicine"],
            "gp_surgery": ["gp", "doctor", "surgery", "general practitioner", "medical centre"],
            "dental": ["dentist", "dental", "teeth", "tooth"],
            "optician": ["optician", "optometrist", "eye test", "glasses", "vision"],
            "hospital": ["hospital", "a&e", "emergency", "accident"],
            "walk_in_centre": ["walk in", "walk-in", "minor injuries", "urgent care"],
            "mental_health": ["mental health", "counselling", "therapy", "psychiatric"],
        }
        
        for facility_type, keywords in type_keywords.items():
            for keyword in keywords:
                if keyword in query_lower:
                    return facility_type
        
        return None
    
    def extract_service_intent(self, query: str) -> List[str]:
        """
        Extract service-related intents from a query
        """
        query_lower = query.lower()
        
        service_patterns = {
            "flu vaccination": ["flu jab", "flu shot", "flu vaccine", "influenza"],
            "covid vaccination": ["covid jab", "covid vaccine", "coronavirus vaccine"],
            "blood test": ["blood test", "blood work", "phlebotomy"],
            "prescription": ["prescription", "medicine", "medication", "collect prescription"],
            "24 hour": ["24 hour", "24hr", "all night", "late night", "open now"],
            "emergency": ["emergency", "urgent", "now"],
            "new patient": ["register", "new patient", "sign up", "join"],
        }
        
        found_intents = []
        for service, patterns in service_patterns.items():
            for pattern in patterns:
                if pattern in query_lower:
                    found_intents.append(service)
                    break
        
        return found_intents
    
    def calculate_name_similarity(self, name1: str, name2: str) -> float:
        """
        Calculate similarity between two facility names
        """
        return fuzz.token_set_ratio(name1.lower(), name2.lower()) / 100.0
    
    def deduplicate_facilities(
        self,
        facilities: List[Dict[str, Any]],
        name_key: str = "name",
        threshold: float = 0.85
    ) -> List[Dict[str, Any]]:
        """
        Remove duplicate facilities based on name similarity
        """
        if not facilities:
            return []
        
        unique = []
        seen_names = []
        
        for facility in facilities:
            name = facility.get(name_key, "")
            
            # Check if similar to any seen name
            is_duplicate = False
            for seen in seen_names:
                if self.calculate_name_similarity(name, seen) >= threshold:
                    is_duplicate = True
                    break
            
            if not is_duplicate:
                unique.append(facility)
                seen_names.append(name)
        
        return unique


# Singleton instance
_fuzzy_matcher: Optional[FuzzyMatcher] = None

def get_fuzzy_matcher() -> FuzzyMatcher:
    """Get or create fuzzy matcher instance"""
    global _fuzzy_matcher
    if _fuzzy_matcher is None:
        _fuzzy_matcher = FuzzyMatcher()
    return _fuzzy_matcher
