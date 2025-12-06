# 🔗 Nexus-GraphRAG: OSINT Knowledge Graph Analysis Platform

**Nexus-GraphRAG** is an advanced intelligence analysis and knowledge graph visualization platform that leverages AI-powered RAG (Retrieval-Augmented Generation) to extract, analyze, and explore complex relationships from unstructured documents. Designed for OSINT professionals, forensic analysts, and intelligence teams.

## 🎯 Features

- **📊 Interactive 3D Graph Visualization** – Explore knowledge graphs in an immersive 3D environment powered by Three.js
- **🤖 AI-Powered Entity & Relationship Extraction** – Automatically extract entities, people, organizations, locations, and relationships from PDF documents
- **💬 Intelligent RAG-Based Chat Interface** – Ask questions about your graph with context-aware AI responses grounded in document evidence
- **🔍 Advanced Query System** – Analyze node relationships, connections, and pathways with natural language queries
- **📚 Vector Database Integration** – ChromaDB-powered semantic search for document evidence retrieval
- **⚡ Real-time Graph Updates** – Dynamic graph updates as new documents are processed
- **🧠 Forensic-Grade Analysis** – Designed specifically for OSINT, fraud detection, and intelligence analysis

## 🏗️ Architecture

```
Nexus-GraphRAG/
├── backend/                # FastAPI server & graph processing
│   ├── main.py            # API endpoints and AI integration
│   ├── generate_data.py   # Sample data generation
│   ├── requirements.txt   # Python dependencies
│   └── data.json          # Knowledge graph data store
├── frontend/              # React + Vite + Three.js UI
│   ├── src/
│   │   ├── App.jsx        # Main UI component
│   │   ├── main.jsx       # Entry point
│   │   ├── index.css      # Global styles
│   │   └── App.css        # Component styles
│   ├── package.json       # Frontend dependencies
│   ├── vite.config.js     # Vite configuration
│   └── eslint.config.js   # Linting configuration
├── CONTRIBUTING.md        # Contribution guidelines
├── DEPLOYMENT.md          # Production deployment guide
├── LICENSE                # MIT License
└── README.md              # This file
```

## 🚀 Quick Start

### Prerequisites

- **Python 3.9+**
- **Node.js 18+**
- **NVIDIA API Key** (for Nemotron LLM access)

### Backend Setup

```bash
cd backend

# Create virtual environment
python -m venv venv

# Activate virtual environment
# On Windows:
venv\Scripts\activate
# On macOS/Linux:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env and add your NVIDIA_API_KEY

# Run the server
uvicorn main:app --reload
```

Backend runs on: **http://127.0.0.1:8000**
API Documentation: **http://127.0.0.1:8000/docs**

### Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev
```

Frontend runs on: **http://localhost:5173**

## 📡 API Endpoints

### `GET /graph-data`
Returns the current knowledge graph data.

```json
{
  "nodes": [
    {"id": "Entity1", "group": "Category", "type": "Type"}
  ],
  "links": [
    {"source": "Entity1", "target": "Entity2", "value": "relationship"}
  ]
}
```

### `POST /chat`
Send a query about the graph with optional node context. Responses are grounded in document evidence via RAG.

**Request:**
```json
{
  "message": "What is connected to this node?",
  "selected_nodes": ["Entity1", "Entity2"]
}
```

**Response:**
```json
{
  "reply": "Entity1 is connected to Entity2 through a relationship...",
  "related_nodes": ["Entity3", "Entity4"]
}
```

### `POST /upload-pdf`
Extract entities and relationships from a PDF document. Uses parallel chunk processing for speed.

**Request:** Multipart form with `file` field containing PDF

**Response:**
```json
{
  "status": "success",
  "nodes_extracted": 15
}
```

## ⚙️ Configuration

### Environment Variables

Create a `.env` file in the `backend/` directory:

```env
NVIDIA_API_KEY=your_nvidia_api_key_here
```

See `.env.example` for all available options.

## 🛠️ Development

### Running in Development Mode

**Terminal 1 (Backend):**
```bash
cd backend
source venv/bin/activate  # or venv\Scripts\activate on Windows
uvicorn main:app --reload
```

**Terminal 2 (Frontend):**
```bash
cd frontend
npm run dev
```

### Build for Production

**Backend:**
```bash
# No build step needed - deploy uvicorn server directly
```

**Frontend:**
```bash
cd frontend
npm run build
# Output: frontend/dist/
```

### Linting & Quality

```bash
cd frontend
npm run lint
```

## 📚 How It Works

1. **Document Ingestion** → Upload PDF documents containing intelligence data
2. **Text Extraction** → Extract and split text into manageable chunks
3. **Vector Storage** → Store document chunks in ChromaDB for semantic search
4. **Entity Extraction** → Use Llama 3.1 LLM to identify entities and relationships
5. **Graph Construction** → Build NetworkX graph from extracted data
6. **Visualization** → Render interactive 3D graph with real-time updates
7. **RAG-Based Chat** → Query the graph with AI responses grounded in documents
8. **Forensic Analysis** → Analyze connections, patterns, and intelligence relationships

## 🔐 Security Considerations

- **API CORS** – Currently set to allow all origins (`*`). **Restrict in production.**
- **API Keys** – Never commit API keys to version control. Use `.env` files.
- **Input Validation** – All user inputs are validated before processing
- **Rate Limiting** – Implement rate limiting for production deployments
- **PDF Validation** – Validate file size and format before processing
- **Evidence Trail** – All extracted data maintains source document references

## 📦 Dependencies

### Backend
- **FastAPI** – Modern Python web framework
- **NetworkX** – Graph data structures and algorithms
- **OpenAI SDK** – Integration with NVIDIA Nemotron LLM
- **ChromaDB** – Vector database for RAG
- **pypdf** – PDF text extraction
- **python-dotenv** – Environment variable management
- **Pydantic** – Data validation

### Frontend
- **React 19** – UI library
- **Vite** – Build tool
- **Three.js (react-force-graph-3d)** – 3D graph visualization
- **Framer Motion** – Animation library
- **React Markdown** – Markdown rendering for chat responses

## 🐛 Troubleshooting

### PDF Upload Returns "Expecting value" Error
The AI response may contain thinking tags or formatting. The backend strips these automatically. If issues persist:
- Verify NVIDIA API key is valid
- Ensure PDF has extractable text (not scanned images)
- Check backend logs for detailed error messages

### Graph Data Not Loading
- Ensure backend is running on `http://127.0.0.1:8000`
- Check browser console for network errors
- Verify CORS settings are correct for your environment

### 3D Graph Not Rendering
- Ensure WebGL is supported in your browser
- Try a different browser (Chrome, Firefox, Edge recommended)
- Clear browser cache and restart dev server
- Check for JavaScript errors in console

### Vector Database Issues
- Ensure ChromaDB is properly initialized
- Check that document chunks are being created
- Verify semantic search is returning results

## 🤝 Contributing

We welcome contributions! Please see [CONTRIBUTING.md](CONTRIBUTING.md) for detailed guidelines.

Quick start:
1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🔗 References

- [FastAPI Documentation](https://fastapi.tiangolo.com/)
- [React Documentation](https://react.dev/)
- [Three.js Documentation](https://threejs.org/)
- [NetworkX Documentation](https://networkx.org/)
- [ChromaDB Documentation](https://docs.trychroma.com/)
- [NVIDIA API Documentation](https://docs.nvidia.com/cloud/nvapicloud/)

## 📞 Support & Discussions

For issues, questions, or suggestions:
- Open an issue on GitHub
- Check existing issues for solutions
- Review the troubleshooting section above
- Submit feature requests with detailed descriptions

---

**Nexus-GraphRAG: Intelligence Through Connected Data**

Made with ❤️ using React, FastAPI, and AI
