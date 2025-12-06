import React, { useState, useEffect, useRef } from 'react';
import ForceGraph3D from 'react-force-graph-3d';
import ReactMarkdown from 'react-markdown';
import { motion, AnimatePresence } from 'framer-motion';

const styles = {
  glass: {
    background: 'rgba(10, 15, 30, 0.75)', 
    backdropFilter: 'blur(16px)',
    border: '1px solid rgba(5, 217, 232, 0.3)',
    boxShadow: '0 0 40px rgba(5, 217, 232, 0.1)',
  },
  glowText: {
    textShadow: '0 0 12px rgba(5, 217, 232, 0.9)',
  },
  terminalFont: {
    fontFamily: "'Share Tech Mono', monospace",
  }
};

function App() {
  const [graphData, setGraphData] = useState({ nodes: [], links: [] });
  const [selectedNodes, setSelectedNodes] = useState(new Set());
  const [aiHighlights, setAiHighlights] = useState(new Set());
  const [hoverNode, setHoverNode] = useState(null); 
  const [chatMessage, setChatMessage] = useState("");
  const [chatHistory, setChatHistory] = useState([
    { sender: "SYSTEM", text: "BOOT SEQUENCE INITIATED..." },
    { sender: "SYSTEM", text: "AWAITING NEURAL LINK..." }
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  
  const fgRef = useRef();
  const chatEndRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    fetch('http://127.0.0.1:8000/graph-data')
      .then(res => res.json())
      .then(data => setGraphData(data))
      .catch(console.error);
  }, []);

  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [chatHistory]);

  const getNodeColor = (node) => {
    if (selectedNodes.has(node.id)) return '#00FF00'; 
    if (aiHighlights.has(node.id)) return '#FFD700'; 

    if (selectedNodes.size > 0 || aiHighlights.size > 0) {
        if (node.group === 'Risk') return 'rgba(255, 42, 109, 0.3)'; 
        return 'rgba(119, 0, 255, 0.3)'; 
    }
    if (node.group === 'Risk') return '#FF2A6D'; 
    if (node.group === 'Person') return '#05D9E8'; 
    return '#7700FF'; 
  };

  const handleNodeClick = (node, event) => {
    const newSelection = new Set(selectedNodes);
    if (event.ctrlKey || event.metaKey) {
      newSelection.has(node.id) ? newSelection.delete(node.id) : newSelection.add(node.id);
    } else {
      newSelection.clear();
      newSelection.add(node.id);
    }
    setSelectedNodes(newSelection);
    setAiHighlights(new Set());
    
    if (newSelection.size === 1 && !event.ctrlKey) {
        const distRatio = 1 + 50/Math.hypot(node.x, node.y, node.z);
        fgRef.current.cameraPosition(
            { x: node.x * distRatio, y: node.y * distRatio, z: node.z * distRatio },
            node,
            2000
        );
    }
  };

  const handleChat = async () => {
    if (!chatMessage.trim()) return;
    const newHistory = [...chatHistory, { sender: "USER", text: chatMessage }];
    setChatHistory(newHistory);
    setChatMessage("");
    setIsLoading(true);

    try {
      const res = await fetch('http://127.0.0.1:8000/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: chatMessage, selected_nodes: Array.from(selectedNodes) })
      });
      const data = await res.json();
      if (data.related_nodes) setAiHighlights(new Set(data.related_nodes));
      setChatHistory(prev => [...prev, { sender: "AI", text: data.reply }]);
    } catch (e) {
      setChatHistory(prev => [...prev, { sender: "SYSTEM", text: "❌ UPLINK FAILED." }]);
    }
    setIsLoading(false);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setIsUploading(true);
    setChatHistory(prev => [...prev, { sender: "SYSTEM", text: `📥 DECRYPTING: ${file.name}...` }]);
    
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch('http://127.0.0.1:8000/upload-pdf', { method: 'POST', body: formData });
      const data = await res.json();
      if (data.status === "success") {
        setChatHistory(prev => [...prev, { sender: "SYSTEM", text: `✅ MERGE COMPLETE. [${data.nodes_extracted} ENTITIES]` }]);
        const newData = await fetch('http://127.0.0.1:8000/graph-data').then(r => r.json());
        setGraphData(newData);
        setSelectedNodes(new Set());
      } else {
        setChatHistory(prev => [...prev, { sender: "SYSTEM", text: "❌ DATA CORRUPTED." }]);
      }
    } catch { setChatHistory(prev => [...prev, { sender: "SYSTEM", text: "❌ UPLOAD FAILED." }]); }
    setIsUploading(false);
  };

  return (
    <div style={{ 
      width: "100vw", height: "100vh", 
      backgroundColor: '#050510', 
      backgroundImage: `radial-gradient(circle at 50% 50%, rgba(5, 217, 232, 0.1) 0%, transparent 50%), linear-gradient(0deg, rgba(0,0,0,1) 0%, rgba(10,15,30,1) 100%)`,
      position: "relative", overflow: "hidden", fontFamily: "'Rajdhani', sans-serif", color: '#fff' 
    }}>
      <div style={{
        position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
        background: 'linear-gradient(rgba(18, 16, 16, 0) 50%, rgba(0, 0, 0, 0.25) 50%), linear-gradient(90deg, rgba(255, 0, 0, 0.06), rgba(0, 255, 0, 0.02), rgba(0, 0, 255, 0.06))',
        backgroundSize: '100% 2px, 3px 100%', pointerEvents: 'none', zIndex: 5
      }}></div>

      <ForceGraph3D
        key={graphData.nodes.length}
        ref={fgRef}
        graphData={graphData}
        nodeLabel="id"
        nodeColor={getNodeColor}
        linkColor={link => (selectedNodes.has(link.source.id) && selectedNodes.has(link.target.id) ? '#00FF00' : '#05D9E8')}
        linkOpacity={0.2}
        linkWidth={link => (selectedNodes.has(link.source.id) && selectedNodes.has(link.target.id) ? 3 : 1)}
        linkDirectionalParticles={link => (selectedNodes.has(link.source.id) && selectedNodes.has(link.target.id) ? 5 : 0)}
        linkDirectionalParticleSpeed={0.02}
        nodeRelSize={7}
        onNodeClick={handleNodeClick}
        onNodeHover={setHoverNode}
        backgroundColor="rgba(0,0,0,0)"
        showNavInfo={false}
      />

      <motion.div 
        initial={{ y: -100 }} animate={{ y: 0 }} transition={{ duration: 0.8 }}
        style={{ 
          position: 'absolute', top: 0, left: 0, width: '100%', height: '70px', 
          ...styles.glass, borderBottom: '1px solid #05D9E8', display: 'flex', alignItems: 'center', padding: '0 40px',
          justifyContent: 'space-between', zIndex: 10, boxSizing: 'border-box'
        }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '25px' }}>
           <h1 style={{ margin: 0, fontSize: '28px', fontFamily: "'Orbitron', sans-serif", letterSpacing: '4px', ...styles.glowText }}>
             NEXUS-GraphRAG <span style={{ color: '#05D9E8', fontSize: '12px' }}>// OSINT CORE</span>
           </h1>
           <div style={{ height: '25px', width: '1px', background: '#333' }}></div>
           <div style={{ fontSize: '12px', color: '#aaa', ...styles.terminalFont }}>INTELLIGENCE ANALYTICS TERMINAL</div>
        </div>
        <div style={{ display: 'flex', gap: '20px', alignItems: 'center' }}>
            <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '10px', color: '#aaa' }}>SYSTEM STATUS</div>
                <div style={{ fontSize: '14px', color: '#00FF00', fontWeight: 'bold' }}>ONLINE</div>
            </div>
            <input type="file" ref={fileInputRef} style={{display: 'none'}} accept=".pdf" onChange={handleFileUpload} />
            <button 
              onClick={() => fileInputRef.current.click()}
              disabled={isUploading}
              style={{
                background: isUploading ? '#FF2A6D' : 'rgba(5, 217, 232, 0.1)',
                border: '1px solid #05D9E8', color: '#05D9E8', padding: '10px 30px',
                fontFamily: "'Orbitron', sans-serif", fontSize: '12px', letterSpacing: '2px', cursor: 'pointer',
                transition: 'all 0.3s'
              }}
            >
              {isUploading ? "DECRYPTING..." : "INGEST DATA"}
            </button>
        </div>
      </motion.div>

      <AnimatePresence>
      {(selectedNodes.size > 0 || hoverNode) && (
        <motion.div 
          initial={{ x: -300, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -300, opacity: 0 }}
          style={{ 
            position: 'absolute', top: 100, left: 40, width: '280px', 
            ...styles.glass, padding: '20px', borderRadius: '4px', zIndex: 10
          }}>
          {hoverNode && !selectedNodes.has(hoverNode.id) ? (
            <>
              <div style={{ fontSize: '10px', color: '#aaa', letterSpacing: '2px', marginBottom: '5px' }}>DETECTED OBJECT</div>
              <div style={{ fontSize: '18px', color: '#fff', ...styles.glowText }}>{hoverNode.id}</div>
              <div style={{ fontSize: '12px', color: '#05D9E8', marginTop: '5px' }}>TYPE: {hoverNode.group.toUpperCase()}</div>
            </>
          ) : (
            <>
              <div style={{ fontSize: '10px', color: '#05D9E8', letterSpacing: '2px', borderBottom: '1px solid rgba(5,217,232,0.3)', paddingBottom: '5px', marginBottom: '10px' }}>
                LOCKED TARGETS [{selectedNodes.size}]
              </div>
              <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
                {Array.from(selectedNodes).map(id => (
                    <div key={id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '6px', ...styles.terminalFont }}>
                        <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '180px' }}>{id}</span>
                        <span style={{ color: '#00FF00' }}>[ON]</span>
                    </div>
                ))}
              </div>
              <div style={{ fontSize: '10px', color: '#aaa', marginTop: '15px', fontStyle: 'italic' }}>Hold CTRL to multi-select</div>
            </>
          )}
        </motion.div>
      )}
      </AnimatePresence>

      <motion.div 
        initial={{ x: 500, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ duration: 1 }}
        style={{ 
          position: 'absolute', bottom: 40, right: 40, width: '400px', height: '60%', 
          ...styles.glass, display: 'flex', flexDirection: 'column', zIndex: 10, borderRadius: '4px'
        }}>
        <div style={{ padding: '15px 20px', borderBottom: '1px solid rgba(5, 217, 232, 0.3)', background: 'rgba(5, 217, 232, 0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontFamily: "'Orbitron', sans-serif", color: '#fff', letterSpacing: '2px', fontSize: '12px' }}>INTELLIGENCE LOG</span>
          <div style={{ width: '6px', height: '6px', background: '#00FF00', borderRadius: '50%', boxShadow: '0 0 8px #00FF00' }}></div>
        </div>
        <div style={{ flexGrow: 1, overflowY: 'auto', padding: '20px', display: 'flex', flexDirection: 'column', gap: '15px' }}>
          {chatHistory.map((msg, idx) => (
            <div key={idx} style={{ alignSelf: msg.sender === "USER" ? "flex-end" : "flex-start", maxWidth: '90%' }}>
              <div style={{ fontSize: '10px', color: msg.sender === "USER" ? '#05D9E8' : '#FF2A6D', marginBottom: '2px', ...styles.terminalFont }}>
                 {msg.sender === "USER" ? ">> OPERATOR" : ">> SYSTEM AI"}
              </div>
              <div style={{ background: msg.sender === "USER" ? 'rgba(5, 217, 232, 0.1)' : 'rgba(255, 42, 109, 0.05)', borderLeft: `2px solid ${msg.sender === "USER" ? '#05D9E8' : '#FF2A6D'}`, padding: '10px 14px', color: '#ddd', fontSize: '13px', lineHeight: '1.5' }}>
                <ReactMarkdown>{msg.text}</ReactMarkdown>
              </div>
            </div>
          ))}
          {isLoading && <div style={{ color: '#05D9E8', fontSize: '12px', paddingLeft: '10px', ...styles.terminalFont }}>_PROCESSING QUERY...</div>}
          <div ref={chatEndRef} />
        </div>
        <div style={{ padding: '20px', borderTop: '1px solid rgba(5, 217, 232, 0.3)' }}>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <span style={{ color: '#05D9E8', fontSize: '18px' }}>›</span>
            <input style={{ flexGrow: 1, background: 'transparent', border: 'none', color: '#fff', outline: 'none', fontFamily: 'Rajdhani, sans-serif', fontSize: '16px' }} value={chatMessage} onChange={(e) => setChatMessage(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleChat()} placeholder="Enter command..." autoComplete="off" />
          </div>
        </div>
      </motion.div>
    </div>
  );
}

export default App;
