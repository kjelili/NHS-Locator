"""
Embedding Service using Sentence Transformers
Generates semantic embeddings for search queries and facility data
"""
import logging

import numpy as np
from typing import List, Optional, Union
from functools import lru_cache
from ..config import get_settings



logger = logging.getLogger("nhs_locator.ai")

class EmbeddingService:
    """Service for generating text embeddings using sentence transformers"""
    
    def __init__(self):
        self.settings = get_settings()
        self.model_name = self.settings.embedding_model
        self._model = None
        self._embedding_dim = 384  # Default for all-MiniLM-L6-v2
    
    @property
    def model(self):
        """Lazy load the embedding model"""
        if self._model is None:
            try:
                from sentence_transformers import SentenceTransformer
                logger.info("Loading embedding model: %s", self.model_name)
                self._model = SentenceTransformer(self.model_name)
                self._embedding_dim = self._model.get_sentence_embedding_dimension()
            except ImportError:
                logger.warning("sentence-transformers not installed, using fallback embeddings")
                self._model = None
        return self._model
    
    @property
    def embedding_dim(self) -> int:
        """Get the embedding dimension"""
        return self._embedding_dim
    
    def encode(self, text: Union[str, List[str]]) -> np.ndarray:
        """
        Encode text into embeddings
        
        Args:
            text: Single string or list of strings to encode
            
        Returns:
            Numpy array of embeddings (2D for list, 1D for single string)
        """
        if self.model is None:
            # Fallback to simple hash-based embeddings if model not available
            return self._fallback_encode(text)
        
        # Ensure text is a list
        if isinstance(text, str):
            texts = [text]
            single = True
        else:
            texts = text
            single = False
        
        # Preprocess texts
        texts = [self._preprocess(t) for t in texts]
        
        # Generate embeddings
        embeddings = self.model.encode(
            texts,
            convert_to_numpy=True,
            normalize_embeddings=True,
            show_progress_bar=False
        )
        
        if single:
            return embeddings[0]
        return embeddings
    
    def encode_query(self, query: str) -> np.ndarray:
        """
        Encode a search query with special preprocessing for queries
        """
        # Expand common healthcare abbreviations
        query = self._expand_healthcare_terms(query)
        return self.encode(query)
    
    def encode_facility(self, name: str, services: List[str] = None) -> np.ndarray:
        """
        Encode a facility for semantic search
        Combines name and services for richer representation
        """
        text_parts = [name]
        
        if services:
            text_parts.extend(services[:5])  # Limit services to avoid too long text
        
        combined = ". ".join(text_parts)
        return self.encode(combined)
    
    def similarity(self, embedding1: np.ndarray, embedding2: np.ndarray) -> float:
        """
        Calculate cosine similarity between two embeddings
        """
        return float(np.dot(embedding1, embedding2))
    
    def batch_similarity(
        self,
        query_embedding: np.ndarray,
        embeddings: np.ndarray
    ) -> np.ndarray:
        """
        Calculate similarity between query and multiple embeddings
        """
        return np.dot(embeddings, query_embedding)
    
    def _preprocess(self, text: str) -> str:
        """Preprocess text for embedding"""
        # Convert to lowercase
        text = text.lower().strip()
        
        # Remove extra whitespace
        text = " ".join(text.split())
        
        return text
    
    def _expand_healthcare_terms(self, text: str) -> str:
        """Expand common healthcare abbreviations and terms"""
        expansions = {
            "gp": "general practitioner doctor",
            "nhs": "national health service",
            "a&e": "accident and emergency",
            "ae": "accident and emergency",
            "flu jab": "flu vaccination influenza",
            "covid jab": "covid vaccination coronavirus",
            "blood test": "phlebotomy blood testing",
            "x-ray": "x-ray radiology imaging",
            "mri": "magnetic resonance imaging scan",
            "sti": "sexually transmitted infection",
            "utc": "urgent treatment centre",
            "ooh": "out of hours",
        }
        
        text_lower = text.lower()
        for abbrev, expansion in expansions.items():
            if abbrev in text_lower:
                text = text_lower.replace(abbrev, f"{abbrev} {expansion}")
        
        return text
    
    def _fallback_encode(self, text: Union[str, List[str]]) -> np.ndarray:
        """
        Fallback encoding using simple TF-IDF style vectors
        Used when sentence-transformers is not available
        """
        import hashlib
        
        if isinstance(text, str):
            texts = [text]
            single = True
        else:
            texts = text
            single = False
        
        embeddings = []
        for t in texts:
            # Create a simple hash-based embedding
            t = self._preprocess(t)
            words = t.split()
            
            embedding = np.zeros(self._embedding_dim)
            for i, word in enumerate(words):
                # Hash each word to get indices
                h = int(hashlib.md5(word.encode()).hexdigest(), 16)
                indices = [h % self._embedding_dim, (h >> 8) % self._embedding_dim]
                for idx in indices:
                    embedding[idx] += 1.0 / (i + 1)  # Weight by position
            
            # Normalize
            norm = np.linalg.norm(embedding)
            if norm > 0:
                embedding = embedding / norm
            
            embeddings.append(embedding)
        
        if single:
            return embeddings[0]
        return np.array(embeddings)


# Singleton instance
_embedding_service: Optional[EmbeddingService] = None

def get_embedding_service() -> EmbeddingService:
    """Get or create embedding service instance"""
    global _embedding_service
    if _embedding_service is None:
        _embedding_service = EmbeddingService()
    return _embedding_service
