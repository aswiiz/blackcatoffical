# Don't Remove Credit #blackcatoffical
# Subscribe YouTube Channel For Amazing Bot #blackcatoffical
# Ask Doubt on telegram edison

import re, base64, json, asyncio
from datetime import datetime, timedelta
from struct import pack
from pyrogram.file_id import FileId
from pymongo import MongoClient
from pymongo.errors import DuplicateKeyError
import motor.motor_asyncio
from info import FILE_DB_URI, SEC_FILE_DB_URI, DATABASE_NAME, COLLECTION_NAME, MULTIPLE_DATABASE, USE_CAPTION_FILTER, MAX_B_TN

# First Database For File Saving 
client = motor.motor_asyncio.AsyncIOMotorClient(FILE_DB_URI)
db = client[DATABASE_NAME]
col = db[COLLECTION_NAME]
ai_cache_col = db['ai_search_cache']

# Second Database For File Saving
sec_client = motor.motor_asyncio.AsyncIOMotorClient(SEC_FILE_DB_URI)
sec_db = sec_client[DATABASE_NAME]
sec_col = sec_db[COLLECTION_NAME]
sec_ai_cache_col = sec_db['ai_search_cache']



async def save_file(media):
    """Save file in the database."""
    
    file_id = unpack_new_file_id(media.file_id)
    raw_file_name = getattr(media, 'file_name', None) or getattr(media, 'title', None) or ""
    file_name = clean_file_name(raw_file_name)
    
    caption_text = None
    if getattr(media, 'caption', None):
        caption_text = media.caption.html if hasattr(media.caption, 'html') else str(media.caption)

    file = {
        'file_id': file_id,
        'file_name': file_name,
        'file_size': getattr(media, 'file_size', 0),
        'caption': caption_text
    }

    if await is_file_already_saved(file_id, file_name):
        return False, 0

    try:
        await col.insert_one(file)
        print(f"{file_name} is successfully saved.")
        return True, 1
    except DuplicateKeyError:
        print(f"{file_name} is already saved.")
        return False, 0
    except Exception as e:
        print(f"Error saving to primary DB: {e}. Trying secondary DB if enabled.")
        if MULTIPLE_DATABASE:
            try:
                await sec_col.insert_one(file)
                print(f"{file_name} is successfully saved in secondary DB.")
                return True, 1
            except DuplicateKeyError:
                print(f"{file_name} is already saved in secondary DB.")
                return False, 0
            except Exception as e2:
                print(f"Error saving to secondary DB: {e2}")
                return False, 2
        else:
            print("Primary DB insert failed and Multiple Database is disabled.")
            return False, 2

def clean_file_name(file_name):
    """Clean and format the file name."""
    file_name = re.sub(r"(_|\-|\.|\+)", " ", str(file_name)) 
    unwanted_chars = ['[', ']', '(', ')', '{', '}']
    
    for char in unwanted_chars:
        file_name = file_name.replace(char, ' ')
        
    cleaned_name = ' '.join(filter(lambda x: not x.startswith('@') and not x.startswith('http') and not x.startswith('www.') and not x.startswith('t.me'), file_name.split()))
    return cleaned_name if cleaned_name else str(file_name)

async def is_file_already_saved(file_id, file_name):
    """Check if the file is already saved in either collection."""
    found = {'file_id': file_id}

    for collection in [col, sec_col]:
        if await collection.find_one(found):
            return True
            
    return False

def build_regex_pattern(query):
    query = query.strip()
    if not query:
        return '.'
    words = query.split()
    patterns = []
    for word in words:
        s_match = re.match(r'^s0*(\d+)$', word, re.I)
        e_match = re.match(r'^(?:e|ep)0*(\d+)$', word, re.I)
        if s_match:
            num = s_match.group(1)
            patterns.append(f'(?=.*\\b(?:s0*{num}\\b|s0*{num}(?=e)|season[\\s\\._-]*0*{num}\\b))')
        elif e_match:
            num = e_match.group(1)
            patterns.append(f'(?=.*(?:\\b(?:e0*{num}|ep0*{num}|episode[\\s\\._-]*0*{num})\\b|(?<=\\d)e0*{num}\\b))')
        else:
            patterns.append(f'(?=.*\\b{re.escape(word)}\\b)')
    return r'^' + r''.join(patterns)

async def get_search_results(chat_id, query, file_type=None, max_results=10, offset=0, filter=False):
    """For given query return (results, next_offset)"""
    
    raw_pattern = build_regex_pattern(query)
    try:
        regex = re.compile(raw_pattern, flags=re.IGNORECASE)
    except:
        regex = query
    filter_criteria = {'file_name': regex}
    files = []
    
    if MULTIPLE_DATABASE:
        # Run both queries in parallel for speed
        results = await asyncio.gather(
            col.find(filter_criteria).sort('$natural', -1).skip(offset).limit(max_results).to_list(length=max_results),
            sec_col.find(filter_criteria).sort('$natural', -1).skip(offset).limit(max_results).to_list(length=max_results)
        )
        for cursor in results:
            for file in cursor:
                files.append(file)
    else:
        files = await col.find(filter_criteria).sort('$natural', -1).skip(offset).limit(max_results).to_list(length=max_results)
        
    raw_results_count = len(files)
    
    unique_files = []
    seen_file_ids = set()
    seen_file_names = set()
    duplicate_file_ids = set()
    
    for file in files:
        file_id = file.get('file_id')
        file_name = file.get('file_name')
        
        if file_id not in seen_file_ids and file_name not in seen_file_names:
            unique_files.append(file)
            seen_file_ids.add(file_id)
            seen_file_names.add(file_name)
        else:
            if file_id in seen_file_ids:
                duplicate_file_ids.add(file_id)
                
    files = unique_files
    unique_results_count = len(files)
    
    import logging
    logger = logging.getLogger(__name__)
    logger.info(f"Search Query: '{query}' | Raw Results: {raw_results_count} | Unique Results: {unique_results_count} | Duplicate File IDs: {list(duplicate_file_ids)}")
    print(f"Search Query: '{query}' | Raw Results: {raw_results_count} | Unique Results: {unique_results_count} | Duplicate File IDs: {list(duplicate_file_ids)}")

    if MULTIPLE_DATABASE:
        # Count in parallel too
        counts = await asyncio.gather(
            col.count_documents(filter_criteria),
            sec_col.count_documents(filter_criteria)
        )
        total_results = sum(counts)
    else:
        total_results = await col.count_documents(filter_criteria)

    next_offset = "" if (offset + max_results) >= total_results else (offset + max_results)
    return files, next_offset, total_results

async def get_bad_files(query, file_type=None, use_filter=False):
    """For given query return (results, next_offset)"""
    
    raw_pattern = build_regex_pattern(query)
    try:
        regex = re.compile(raw_pattern, flags=re.IGNORECASE)
    except re.error:
        return [], 0

    filter_criteria = {'file_name': regex}
    if USE_CAPTION_FILTER:
        filter_criteria = {'$or': [filter_criteria, {'caption': regex}]}

    async def count_docs(collection):
        return await collection.count_documents(filter_criteria)

    if MULTIPLE_DATABASE:
        total_results = await count_docs(col) + await count_docs(sec_col)
    else:
        total_results = await count_docs(col)

    async def find_docs(collection):
        return await collection.find(filter_criteria).to_list(length=None)

    if MULTIPLE_DATABASE:
        files = await find_docs(col) + await find_docs(sec_col)
    else:
        files = await find_docs(col)

    return files, total_results

async def get_file_details(query):
    return await col.find_one({'file_id': query}) or await sec_col.find_one({'file_id': query})

def encode_file_id(s: bytes) -> str:
    r = b""
    n = 0
    for i in s + bytes([22]) + bytes([4]):
        if i == 0:
            n += 1
        else:
            if n:
                r += b"\x00" + bytes([n])
                n = 0
            r += bytes([i])
    return base64.urlsafe_b64encode(r).decode().rstrip("=")
    
def unpack_new_file_id(new_file_id):
    """Return file_id"""
    decoded = FileId.decode(new_file_id)
    file_id = encode_file_id(
        pack(
            "<iiqq",
            int(decoded.file_type),
            decoded.dc_id,
            decoded.media_id,
            decoded.access_hash
        )
    )
    return file_id


# Indexing Progress Tracking
progress_col = db['index_progress']

async def retry_mongo_op(coro_fn, max_retries=3, delays=[1, 2, 4]):
    """Retry MongoDB operations up to max_retries times with backoff delays."""
    import logging
    logger = logging.getLogger(__name__)
    for attempt in range(max_retries):
        try:
            return await coro_fn()
        except Exception as e:
            if attempt == max_retries - 1:
                logger.error(f"MongoDB error after {max_retries} attempts: {e}")
                raise e
            logger.warning(f"MongoDB operation failed (attempt {attempt + 1}/{max_retries}): {e}. Retrying in {delays[attempt]}s...")
            await asyncio.sleep(delays[attempt])

async def get_last_indexed_msg_id(chat_id):
    """Get the highest message_id successfully indexed for a chat."""
    async def _op():
        doc = await progress_col.find_one({'_id': str(chat_id)})
        return doc.get('last_msg_id', 0) if doc else 0
    return await retry_mongo_op(_op)

async def update_last_indexed_msg_id(chat_id, msg_id):
    """Update the last indexed message_id for a chat."""
    async def _op():
        await progress_col.update_one(
            {'_id': str(chat_id)},
            {'$max': {'last_msg_id': int(msg_id)}},
            upsert=True
        )
    return await retry_mongo_op(_op)


# --- AI Smart Search Caching & Multi-Query Search ---

async def get_cached_ai_query(original_query: str) -> dict:
    """Retrieve cached AI query correction from MongoDB."""
    if not original_query:
        return None
    key = original_query.lower().strip()
    try:
        found = await ai_cache_col.find_one({'original_query_lower': key})
        if not found and MULTIPLE_DATABASE:
            found = await sec_ai_cache_col.find_one({'original_query_lower': key})
        if found:
            # Check expiry if field present
            expires_at = found.get('expires_at')
            if expires_at and expires_at < datetime.utcnow():
                return None
            return {
                "original_query": found.get("original_query", original_query),
                "corrected_title": found.get("corrected_title", ""),
                "alternative_queries": found.get("alternative_queries", []),
                "year": found.get("year"),
                "is_movie": found.get("is_movie", True)
            }
    except Exception as e:
        import logging
        logging.getLogger(__name__).warning(f"Failed to query ai_search_cache in MongoDB: {e}")
    return None

async def save_cached_ai_query(data: dict):
    """Save an AI query correction into MongoDB cache with 7-day TTL."""
    if not data or not data.get("original_query") or not data.get("corrected_title"):
        return
    key = data["original_query"].lower().strip()
    doc = {
        "original_query": data["original_query"],
        "original_query_lower": key,
        "corrected_title": data["corrected_title"],
        "alternative_queries": data.get("alternative_queries", []),
        "year": data.get("year"),
        "is_movie": data.get("is_movie", True),
        "created_at": datetime.utcnow(),
        "expires_at": datetime.utcnow() + timedelta(days=7)
    }
    try:
        await ai_cache_col.update_one(
            {"original_query_lower": key},
            {"$set": doc},
            upsert=True
        )
    except Exception as e:
        import logging
        logging.getLogger(__name__).warning(f"Failed to save to ai_search_cache in MongoDB: {e}")

async def search_with_ai_corrections(chat_id, corrected_data: dict, max_results=10, offset=0, filter=True):
    """
    Search MongoDB using the AI-corrected title and its alternative keywords.
    Reuses existing get_search_results to ensure consistent regex building and deduplication.
    Returns (files, next_offset, total_results, matched_query)
    """
    if not corrected_data:
        return [], "", 0, ""

    corrected_title = corrected_data.get("corrected_title", "").strip()
    year = corrected_data.get("year")
    alternatives = corrected_data.get("alternative_queries", [])

    candidate_queries = []
    if corrected_title:
        candidate_queries.append(corrected_title)
        if year and str(year) not in corrected_title:
            candidate_queries.append(f"{corrected_title} {year}")

    for alt in alternatives:
        if alt and alt.strip() and alt.strip().lower() not in [q.lower() for q in candidate_queries]:
            candidate_queries.append(alt.strip())

    import logging
    logger = logging.getLogger(__name__)

    # Try each candidate query in order of confidence
    for query_term in candidate_queries:
        try:
            files, next_offset, total_results = await get_search_results(
                chat_id=chat_id,
                query=query_term,
                max_results=max_results,
                offset=offset,
                filter=filter
            )
            if files and total_results > 0:
                logger.info(f"AI Smart Search match found for candidate query '{query_term}' (orig: '{corrected_data.get('original_query')}'): {total_results} results")
                return files, next_offset, total_results, query_term
        except Exception as e:
            logger.error(f"Error querying DB with AI alternative '{query_term}': {e}")
            continue

    return [], "", 0, ""


