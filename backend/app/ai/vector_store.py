"""
Vector Store using FAISS
Stores and searches facility embeddings for semantic search
"""
import logging

import numpy as np
from typing import List, Tuple, Optional, Dict, Any
import json
import os
from .embeddings import get_embedding_service



logger = logging.getLogger("nhs_locator.ai")

class VectorStore:
    """FAISS-based vector store for semantic search"""
    
    def __init__(self, dimension: int = 384):
        self.dimension = dimension
        self._index = None
        self._id_map: Dict[int, str] = {}  # FAISS index -> facility ID
        self._metadata: Dict[str, Dict[str, Any]] = {}  # facility ID -> metadata
        self._faiss_available = False
        
        # Try to import FAISS
        try:
            import faiss
            self._faiss = faiss
            self._faiss_available = True
        except ImportError:
            logger.info("FAISS not available, using numpy-based similarity search")
            self._faiss = None
            self._embeddings_list = []  # Fallback storage
    
    @property
    def index(self):
        """Lazy initialize FAISS index"""
        if self._index is None and self._faiss_available:
            # Use IndexFlatIP for cosine similarity (normalized vectors)
            self._index = self._faiss.IndexFlatIP(self.dimension)
        return self._index
    
    @property
    def size(self) -> int:
        """Get number of vectors in store"""
        if self._faiss_available and self._index is not None:
            return self._index.ntotal
        return len(self._embeddings_list)
    
    def add(
        self,
        facility_id: str,
        embedding: np.ndarray,
        metadata: Optional[Dict[str, Any]] = None
    ):
        """
        Add a facility embedding to the store
        
        Args:
            facility_id: Unique facility identifier
            embedding: Numpy array of shape (dimension,)
            metadata: Optional metadata (name, type, services, etc.)
        """
        # Ensure embedding is 2D for FAISS
        if embedding.ndim == 1:
            embedding = embedding.reshape(1, -1)
        
        # Normalize embedding for cosine similarity
        norm = np.linalg.norm(embedding, axis=1, keepdims=True)
        embedding = embedding / (norm + 1e-8)
        
        if self._faiss_available:
            # Get current index position
            idx = self.index.ntotal
            
            # Add to FAISS index
            self.index.add(embedding.astype(np.float32))
            
            # Store mapping
            self._id_map[idx] = facility_id
        else:
            # Fallback: store in list
            self._embeddings_list.append({
                "id": facility_id,
                "embedding": embedding[0]
            })
        
        # Store metadata
        if metadata:
            self._metadata[facility_id] = metadata
    
    def add_batch(
        self,
        facility_ids: List[str],
        embeddings: np.ndarray,
        metadata_list: Optional[List[Dict[str, Any]]] = None
    ):
        """
        Add multiple facility embeddings at once
        """
        if embeddings.ndim == 1:
            embeddings = embeddings.reshape(1, -1)
        
        # Normalize embeddings
        norms = np.linalg.norm(embeddings, axis=1, keepdims=True)
        embeddings = embeddings / (norms + 1e-8)
        
        if self._faiss_available:
            # Get starting index
            start_idx = self.index.ntotal
            
            # Add all to FAISS
            self.index.add(embeddings.astype(np.float32))
            
            # Store mappings
            for i, facility_id in enumerate(facility_ids):
                self._id_map[start_idx + i] = facility_id
        else:
            # Fallback
            for i, facility_id in enumerate(facility_ids):
                self._embeddings_list.append({
                    "id": facility_id,
                    "embedding": embeddings[i]
                })
        
        # Store metadata
        if metadata_list:
            for facility_id, metadata in zip(facility_ids, metadata_list):
                self._metadata[facility_id] = metadata
    
    def search(
        self,
        query_embedding: np.ndarray,
        k: int = 10,
        threshold: float = 0.0
    ) -> List[Tuple[str, float, Dict[str, Any]]]:
        """
        Search for similar facilities
        
        Args:
            query_embedding: Query vector
            k: Number of results
            threshold: Minimum similarity score
            
        Returns:
            List of (facility_id, score, metadata) tuples
        """
        if self.size == 0:
            return []
        
        # Ensure query is 2D and normalized
        if query_embedding.ndim == 1:
            query_embedding = query_embedding.reshape(1, -1)
        
        norm = np.linalg.norm(query_embedding)
        if norm > 0:
            query_embedding = query_embedding / norm
        
        if self._faiss_available:
            # FAISS search
            scores, indices = self.index.search(
                query_embedding.astype(np.float32),
                min(k, self.size)
            )
            
            results = []
            for score, idx in zip(scores[0], indices[0]):
                if idx == -1:  # FAISS returns -1 for empty slots
                    continue
                if score < threshold:
                    continue
                
                facility_id = self._id_map.get(idx)
                if facility_id:
                    metadata = self._metadata.get(facility_id, {})
                    results.append((facility_id, float(score), metadata))
            
            return results
        else:
            # Fallback: numpy search
            if not self._embeddings_list:
                return []
            
            embeddings = np.array([e["embedding"] for e in self._embeddings_list])
            scores = np.dot(embeddings, query_embedding.T).flatten()
            
            # Get top k indices
            top_indices = np.argsort(scores)[::-1][:k]
            
            results = []
            for idx in top_indices:
                score = scores[idx]
                if score < threshold:
                    continue
                
                facility_id = self._embeddings_list[idx]["id"]
                metadata = self._metadata.get(facility_id, {})
                results.append((facility_id, float(score), metadata))
            
            return results
    
    def get_metadata(self, facility_id: str) -> Optional[Dict[str, Any]]:
        """Get metadata for a facility"""
        return self._metadata.get(facility_id)
    
    def clear(self):
        """Clear all data from the store"""
        if self._faiss_available:
            self._index = None
        self._embeddings_list = []
        self._id_map = {}
        self._metadata = {}
    
    def save(self, path: str):
        """Save the vector store to disk"""
        os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
        
        if self._faiss_available and self._index is not None:
            # Save FAISS index
            self._faiss.write_index(self._index, f"{path}.faiss")
        
        # Save metadata and mappings
        data = {
            "id_map": self._id_map,
            "metadata": self._metadata,
            "dimension": self.dimension,
        }
        
        if not self._faiss_available:
            # Save embeddings for fallback mode
            data["embeddings"] = [
                {"id": e["id"], "embedding": e["embedding"].tolist()}
                for e in self._embeddings_list
            ]
        
        with open(f"{path}.json", "w") as f:
            json.dump(data, f)
    
    def load(self, path: str) -> bool:
        """Load the vector store from disk"""
        try:
            # Load metadata and mappings
            with open(f"{path}.json", "r") as f:
                data = json.load(f)
            
            self._id_map = {int(k): v for k, v in data.get("id_map", {}).items()}
            self._metadata = data.get("metadata", {})
            self.dimension = data.get("dimension", 384)
            
            if self._faiss_available:
                # Load FAISS index
                if os.path.exists(f"{path}.faiss"):
                    self._index = self._faiss.read_index(f"{path}.faiss")
            else:
                # Load fallback embeddings
                embeddings_data = data.get("embeddings", [])
                self._embeddings_list = [
                    {"id": e["id"], "embedding": np.array(e["embedding"])}
                    for e in embeddings_data
                ]
            
            return True
        except Exception as e:
            logger.warning("Error loading vector store: %s", e)
            return False


# Global service index store
_facility_vector_store: Optional[VectorStore] = None

def get_vector_store() -> VectorStore:
    """Get or create the facility vector store"""
    global _facility_vector_store
    if _facility_vector_store is None:
        embedding_service = get_embedding_service()
        _facility_vector_store = VectorStore(dimension=embedding_service.embedding_dim)
    return _facility_vector_store
