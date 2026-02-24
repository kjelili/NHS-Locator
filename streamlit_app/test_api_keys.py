"""
API Key Validation Script
Run this to test if your NHS and Google API keys are working
"""
import os
import sys
import httpx
from dotenv import load_dotenv

# Fix encoding for Windows
sys.stdout.reconfigure(encoding='utf-8')

# Load environment variables
load_dotenv()

def test_nhs_api():
    """Test NHS Digital API key"""
    api_key = os.getenv("NHS_API_KEY", "")
    
    print("\n" + "="*50)
    print("[NHS] Testing NHS Digital API")
    print("="*50)
    
    if not api_key:
        print("[X] NHS_API_KEY not found in .env file")
        return False
    
    print(f"[i] API Key found: {api_key[:8]}...{api_key[-4:]}")
    
    # Try multiple NHS API endpoints
    endpoints = [
        {
            "name": "Service Search (Organisations)",
            "url": "https://api.nhs.uk/service-search/search",
            "params": {"api-version": "2", "search": "pharmacy", "$top": 1}
        },
        {
            "name": "Service Search (Find)",
            "url": "https://api.nhs.uk/service-search/search/places",
            "params": {"api-version": "2", "searchTerm": "pharmacy", "latitude": "54.9783", "longitude": "-1.6178", "distance": "10"}
        },
        {
            "name": "NHS Choices API",
            "url": "https://api.nhs.uk/organisations",
            "params": {}
        },
    ]
    
    for endpoint in endpoints:
        print(f"\n[>] Trying: {endpoint['name']}")
        try:
            response = httpx.get(
                endpoint["url"],
                params=endpoint["params"],
                headers={
                    "subscription-key": api_key,
                    "Content-Type": "application/json"
                },
                timeout=15.0
            )
            
            print(f"    Status: {response.status_code}")
            
            if response.status_code == 200:
                print("[OK] NHS API Key is VALID!")
                try:
                    data = response.json()
                    if isinstance(data, dict):
                        count = len(data.get('value', data.get('results', [])))
                        print(f"     Found {count} results")
                except:
                    print("     Got valid response")
                return True
            elif response.status_code == 401:
                print("    Unauthorized - key may be invalid")
            elif response.status_code == 403:
                print("    Forbidden - key may not have access")
            elif response.status_code == 404:
                print("    Endpoint not found")
            else:
                print(f"    Response: {response.text[:100]}")
                
        except httpx.TimeoutException:
            print("    Timeout")
        except Exception as e:
            print(f"    Error: {e}")
    
    print("\n[X] NHS API Key could not be validated on any endpoint")
    print("    Note: NHS API may require specific subscription products")
    return False


def test_google_places_api():
    """Test Google Places API key"""
    api_key = os.getenv("GOOGLE_PLACES_API_KEY", "")
    
    print("\n" + "="*50)
    print("[GOOGLE] Testing Google Places API")
    print("="*50)
    
    if not api_key:
        print("[X] GOOGLE_PLACES_API_KEY not found in .env file")
        return False
    
    print(f"[i] API Key found: {api_key[:8]}...{api_key[-4:]}")
    
    try:
        response = httpx.get(
            "https://maps.googleapis.com/maps/api/place/nearbysearch/json",
            params={
                "location": "54.9783,-1.6178",
                "radius": 1000,
                "type": "pharmacy",
                "key": api_key
            },
            timeout=15.0
        )
        
        print(f"[>] Response Status: {response.status_code}")
        data = response.json()
        
        status = data.get("status", "UNKNOWN")
        print(f"[>] API Status: {status}")
        
        if status == "OK":
            print("[OK] Google Places API Key is VALID!")
            results = data.get("results", [])
            print(f"     Sample result: Found {len(results)} places")
            if results:
                print(f"     First result: {results[0].get('name', 'N/A')}")
            return True
        elif status == "ZERO_RESULTS":
            print("[OK] Google Places API Key is VALID! (No results in area)")
            return True
        elif status == "REQUEST_DENIED":
            error_msg = data.get("error_message", "No error message")
            print(f"[X] Google Places API Key is INVALID")
            print(f"    Error: {error_msg}")
            return False
        else:
            print(f"[?] Unexpected status: {status}")
            return False
            
    except Exception as e:
        print(f"[X] Error testing Google Places API: {e}")
        return False


def test_google_geocoding_api():
    """Test Google Geocoding API key"""
    api_key = os.getenv("GOOGLE_PLACES_API_KEY", "") or os.getenv("GOOGLE_MAPS_API_KEY", "")
    
    print("\n" + "="*50)
    print("[GEO] Testing Google Geocoding API")
    print("="*50)
    
    if not api_key:
        print("[X] No Google API key found in .env file")
        return False
    
    try:
        response = httpx.get(
            "https://maps.googleapis.com/maps/api/geocode/json",
            params={
                "address": "NE1 7RU, UK",
                "key": api_key
            },
            timeout=15.0
        )
        
        print(f"[>] Response Status: {response.status_code}")
        data = response.json()
        
        status = data.get("status", "UNKNOWN")
        print(f"[>] API Status: {status}")
        
        if status == "OK":
            print("[OK] Google Geocoding API is VALID!")
            results = data.get("results", [])
            if results:
                location = results[0].get("geometry", {}).get("location", {})
                print(f"     Test postcode NE1 7RU resolved to:")
                print(f"     Lat: {location.get('lat')}, Lng: {location.get('lng')}")
            return True
        elif status == "REQUEST_DENIED":
            error_msg = data.get("error_message", "No error message")
            print(f"[X] Google Geocoding API access DENIED")
            print(f"    Error: {error_msg}")
            print("    [i] Enable Geocoding API at:")
            print("    https://console.cloud.google.com/apis/library/geocoding-backend.googleapis.com")
            return False
        else:
            print(f"[?] Unexpected status: {status}")
            return False
            
    except Exception as e:
        print(f"[X] Error testing Google Geocoding API: {e}")
        return False


def main():
    print("\n" + "="*50)
    print("   NHS LOCATOR - API KEY VALIDATOR")
    print("="*50)
    
    if not os.path.exists(".env"):
        print("\n[X] ERROR: .env file not found!")
        return
    
    print("\n[OK] .env file found")
    
    results = {
        "NHS API": test_nhs_api(),
        "Google Places": test_google_places_api(),
        "Google Geocoding": test_google_geocoding_api(),
    }
    
    print("\n" + "="*50)
    print("SUMMARY")
    print("="*50)
    
    all_valid = True
    for api_name, is_valid in results.items():
        status = "[OK] Valid" if is_valid else "[X] Invalid"
        print(f"   {api_name}: {status}")
        if not is_valid:
            all_valid = False
    
    print("\n" + "="*50)
    if all_valid:
        print("SUCCESS! All API keys are working!")
    else:
        print("Some APIs need attention. See details above.")
    print("="*50 + "\n")


if __name__ == "__main__":
    main()
