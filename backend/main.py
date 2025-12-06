from fastapi import FastAPI, Request, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
import json
import networkx as nx
import os
import re
import asyncio
from dotenv import load_dotenv
from openai import OpenAI
from pypdf import PdfReader
from networkx import shortest_path, NetworkXNoPath

# --- RAG IMPORTS ---
import chromadb
from chromadb.utils import embedding_functions
from langchain_text_splitters import RecursiveCharacterTextSplitter

load_dotenv()
api_key = os.getenv("NVIDIA_API_KEY")

# 2. Initialize OpenAI Client
client = OpenAI(
    base_url="https://integrate.api.nvidia.com/v1",
    api_key=api_key
)

# --- CONFIGURATION ---
FAST_MODEL = "meta/llama-3.1-8b-instruct" 
SMART_MODEL = "meta/llama-3.1-70b-instruct" # Keeping 70B for intelligence, but limiting tokens for speed

# 3. Initialize Vector Database
chroma_client = chromadb.Client()
embed_fn = embedding_functions.SentenceTransformerEmbeddingFunction(model_name="all-MiniLM-L6-v2")
collection = chroma_client.get_or_create_collection(name="case_files", embedding_function=embed_fn)

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

G = nx.Graph()
raw_data = {"nodes": [], "links": []}

# --- HELPER FUNCTIONS ---
def extract_content(response):
    try:
        if hasattr(response, 'choices'):
            return response.choices[0].message.content
        return str(response)
    except:
        return ""

def find_json(text):
    try:
        text = re.sub(r"<think>.*?</think>", "", text, flags=re.DOTALL | re.IGNORECASE)
        match = re.search(r"``````", text, re.DOTALL | re.IGNORECASE)
        if match: return match.group(1)
        start = text.find('{')
        end = text.rfind('}')
        if start != -1 and end != -1: return text[start : end + 1]
        return None
    except:
        return None

# --- CORE LOGIC ---

async def process_vectors(full_text, filename):
    """Task 1: Save text to memory"""
    if not collection: return
    try:
        print(f"⚡ VECTORIZING {filename}...")
        text_splitter = RecursiveCharacterTextSplitter(chunk_size=1200, chunk_overlap=100)
        chunks = text_splitter.split_text(full_text)
        ids = [f"{filename}_id_{i}" for i in range(len(chunks))]
        collection.add(documents=chunks, ids=ids)
        print(f"💾 MEMORY STORED: {len(chunks)} fragments.")
    except Exception as e:
        print(f"Vector Error: {e}")

async def extract_chunk_graph(chunk_text, chunk_id):
    """Helper: Extract graph from a single text chunk"""
    try:
        system_prompt = (
            "You are a Forensic Information Extractor. "
            "Identify key Entities (People, Organizations, Locations, Events) and their Relationships. "
            "Return STRICT JSON: "
            '{"nodes": [{"id": "Name", "group": "Type"}], "links": [{"source": "Name", "target": "Name", "value": "rel"}]}'
        )
        messages = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": f"Extract from:\n{chunk_text}\n\nJSON Output:"}
        ]
        loop = asyncio.get_event_loop()
        completion = await loop.run_in_executor(None, lambda: client.chat.completions.create(
            model=FAST_MODEL, messages=messages, temperature=0.1, max_tokens=2000
        ))
        return find_json(extract_content(completion))
    except Exception as e:
        print(f"Chunk {chunk_id} failed: {e}")
        return None

async def process_full_graph(full_text):
    """Task 2: Recursive Graph Extraction"""
    print("⚡ STARTING FULL-CONTEXT GRAPH EXTRACTION...")
    
    # Process up to 5 chunks (75k chars)
    chunk_size = 15000
    chunks = [full_text[i:i+chunk_size] for i in range(0, len(full_text), chunk_size)]
    max_chunks = 5 
    processing_chunks = chunks[:max_chunks]
    
    print(f"📊 PROCESSING {len(processing_chunks)} CHUNKS IN PARALLEL...")
    
    tasks = [extract_chunk_graph(chunk, i) for i, chunk in enumerate(processing_chunks)]
    results = await asyncio.gather(*tasks)
    
    # Merge results
    merged_nodes = {}
    merged_links = []
    
    for res_json in results:
        if not res_json: continue
        try:
            data = json.loads(res_json)
            for node in data.get("nodes", []):
                nid = node["id"].strip()
                if nid: merged_nodes[nid] = node 
            for link in data.get("links", []):
                merged_links.append(link)
        except: pass
        
    return {"nodes": list(merged_nodes.values()), "links": merged_links}

# --- API ENDPOINTS ---

@app.get("/graph-data")
def get_graph():
    return raw_data

@app.post("/chat")
async def chat_with_graph(request: Request):
    try:
        data = await request.json()
        user_message = data.get("message", "")
        selected_nodes = data.get("selected_nodes", [])
        
        graph_context = []
        if selected_nodes:
            graph_context.append(f"FOCUS: {', '.join(selected_nodes)}")
            if len(selected_nodes) >= 2:
                try:
                    path = shortest_path(G, source=selected_nodes[0], target=selected_nodes[1])
                    graph_context.append(f"PATH: {' -> '.join(path)}")
                except: pass
            for node in selected_nodes:
                if node in G:
                    neighbors = list(G.neighbors(node))[:5] 
                    graph_context.append(f"{node} links: {', '.join(neighbors)}")
        
        graph_context_str = "\n".join(graph_context)
        
        evidence = ""
        if collection:
            try:
                results = collection.query(query_texts=[f"{user_message} {' '.join(selected_nodes)}"], n_results=3)
                if results['documents']: evidence = "\n".join(results['documents'][0])
            except: pass

        # --- NEW SMARTER PROMPT ---
        system_prompt = (
            "You are NEXUS, a Senior Intelligence Analyst. "
            "Your goal is to provide clear, high-level summaries based on the evidence. "
            "INSTRUCTIONS: "
            "1. If the user asks 'What is this case?', summarize the Document Evidence immediately. Do not list nodes/edges. "
            "2. Keep answers under 3-4 sentences unless asked for detail. "
            "3. Focus on the 'Big Picture' (Crimes, Key Players, Outcomes). "
            "4. Do not output JSON or technical graph structures in your text reply."
        )

        user_prompt = f"EVIDENCE:\n{evidence}\n\nGRAPH:\n{graph_context_str}\n\nQUERY: {user_message}"

        completion = client.chat.completions.create(
            model=SMART_MODEL,
            messages=[{"role": "system", "content": system_prompt}, {"role": "user", "content": user_prompt}],
            temperature=0.3, 
            max_tokens=300 # Reduced tokens for faster speed
        )
        
        reply = extract_content(completion).replace("<think>", "").replace("</think>", "").strip()
        highlight_ids = [node for node in G.nodes() if node.lower() in reply.lower()]
        return {"reply": reply, "related_nodes": highlight_ids}

    except Exception as e:
        return {"reply": f"ERROR: {str(e)}"}

@app.post("/upload-pdf")
async def upload_pdf(file: UploadFile = File(...)):
    global G, raw_data
    try:
        print(f"📥 INGESTING: {file.filename}...")
        reader = PdfReader(file.file)
        full_text = "".join([page.extract_text() or "" for page in reader.pages])
        
        graph_data, _ = await asyncio.gather(process_full_graph(full_text), process_vectors(full_text, file.filename))

        # --- DEDUPLICATION FIX ---
        existing_ids = set(node["id"] for node in raw_data["nodes"])
        
        count = 0
        for node in graph_data.get("nodes", []):
            nid = node["id"].strip()
            
            if nid not in existing_ids: 
                existing_ids.add(nid) 
                
                grp = node.get("group", "Unknown")
                if any(k in nid.lower() for k in ["fraud", "illegal", "risk", "bank", "scam"]): grp = "Risk"
                elif any(k in nid.lower() for k in ["inc", "llc", "corp"]): grp = "Company"
                
                G.add_node(nid, group=grp)
                raw_data["nodes"].append({"id": nid, "group": grp})
                count += 1

        for link in graph_data.get("links", []):
            if link["source"] in existing_ids and link["target"] in existing_ids:
                G.add_edge(link["source"], link["target"], relation=link.get("value", "related"))
                raw_data["links"].append(link)

        print(f"✅ GRAPH UPDATED: {count} unique entities added.")
        return {"status": "success", "nodes_extracted": count}
    except Exception as e:
        print(f"Upload Error: {e}")
        return {"status": "error", "message": str(e)}
