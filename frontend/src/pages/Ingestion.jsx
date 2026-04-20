import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Upload, FileType, Code, Share2, Copy, Check, Terminal, TerminalSquare } from 'lucide-react';
import { toast } from 'sonner';
import api from '../services/api';
import { cn } from '../utils/cn';

const TabButton = ({ active, onClick, icon: Icon, children }) => (
  <button
    onClick={onClick}
    className={cn(
      "flex items-center gap-2 px-6 py-4 border-b-2 transition-all duration-200 outline-none",
      active 
        ? "border-primary text-primary bg-primary/5" 
        : "border-transparent text-muted-foreground hover:text-white hover:bg-white/5"
    )}
  >
    <Icon size={18} />
    <span className="font-medium text-sm">{children}</span>
  </button>
);

const CodeBlock = ({ language, code }) => {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success('Code copied to clipboard');
  };

  return (
    <div className="relative group rounded-xl overflow-hidden bg-[#0d1117] border border-white/5">
      <div className="flex items-center justify-between px-4 py-2 border-b border-white/5 bg-white/5">
        <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">{language}</span>
        <button onClick={copy} className="hover:text-white text-muted-foreground transition-colors">
          {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
        </button>
      </div>
      <pre className="p-4 text-xs font-mono text-blue-100 overflow-x-auto">
        <code>{code}</code>
      </pre>
    </div>
  );
};

const Ingestion = () => {
  const [activeTab, setActiveTab] = useState('upload');
  const [file, setFile] = useState(null);
  const [pastedLogs, setPastedLogs] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // (A) Upload Logic
  const handleUpload = async () => {
    if (!file) return toast.error('Please select a file');
    setIsLoading(true);
    const formData = new FormData();
    formData.append('file', file);
    try {
      await api.post('/logs/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      toast.success('File uploaded and processed successfully');
      setFile(null);
    } catch (error) {
      toast.error('Upload failed');
    } finally {
      setIsLoading(false);
    }
  };

  // (B) Paste Logic
  const handlePaste = async () => {
    if (!pastedLogs.trim()) return toast.error('Please enter some logs');
    setIsLoading(true);
    try {
      // Split logs by newline and clean
      const logsArray = pastedLogs.split('\n').filter(l => l.trim());
      await api.post('/logs/paste', { logs: logsArray, service: 'manual_upload' });
      toast.success('Logs processed successfully');
      setPastedLogs('');
    } catch (error) {
      toast.error('Processing failed');
    } finally {
      setIsLoading(false);
    }
  };

  // (C) API Key Logic
  const generateApiKey = async () => {
    setIsLoading(true);
    try {
      const { data } = await api.post('/integration/create-api-key');
      setApiKey(data.api_key);
      toast.success('New API key generated');
    } catch (error) {
      toast.error('Failed to generate key');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-8 pb-12">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Log Ingestion</h1>
        <p className="text-muted-foreground">Connect your infrastructure and stream logs to AnomalyAI</p>
      </div>

      <div className="glass rounded-2xl border border-white/5 overflow-hidden">
        <div className="flex border-b border-white/5 bg-card/40 overflow-x-auto scrollbar-hide">
          <TabButton active={activeTab === 'upload'} onClick={() => setActiveTab('upload')} icon={Upload}>Upload File</TabButton>
          <TabButton active={activeTab === 'paste'} onClick={() => setActiveTab('paste')} icon={Terminal}>Paste Logs</TabButton>
          <TabButton active={activeTab === 'api'} onClick={() => setActiveTab('api')} icon={Code}>API Integration</TabButton>
          <TabButton active={activeTab === 'external'} onClick={() => setActiveTab('external')} icon={Share2}>External Services</TabButton>
        </div>

        <div className="p-8">
          <AnimatePresence mode="wait">
            {activeTab === 'upload' && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-6">
                <div 
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => { e.preventDefault(); setFile(e.dataTransfer.files[0]); }}
                  className="border-2 border-dashed border-border rounded-2xl p-12 text-center transition-all hover:bg-secondary/20 hover:border-primary/50 group cursor-pointer"
                  onClick={() => document.getElementById('file-upload').click()}
                >
                  <input id="file-upload" type="file" className="hidden" accept=".log,.txt" onChange={(e) => setFile(e.target.files[0])} />
                  <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                    <Upload className="text-primary" size={32} />
                  </div>
                  <h3 className="text-lg font-semibold mb-2">{file ? file.name : 'Drop your log file here'}</h3>
                  <p className="text-muted-foreground text-sm">Supports .log, .txt files up to 50MB</p>
                </div>
                <button 
                  disabled={!file || isLoading}
                  onClick={handleUpload}
                  className="w-full bg-primary hover:bg-primary/90 text-white py-4 rounded-xl font-semibold shadow-lg shadow-primary/20 disabled:opacity-50"
                >
                  {isLoading ? 'Processing...' : 'Upload & Analyze Logs'}
                </button>
              </motion.div>
            )}

            {activeTab === 'paste' && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-4">
                <textarea
                  value={pastedLogs}
                  onChange={(e) => setPastedLogs(e.target.value)}
                  placeholder="Paste your raw logs here. One entry per line..."
                  className="w-full h-80 bg-secondary/30 border border-border rounded-xl p-6 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all resize-none"
                />
                <button 
                  disabled={isLoading || !pastedLogs.trim()}
                  onClick={handlePaste}
                  className="w-full bg-primary hover:bg-primary/90 text-white py-4 rounded-xl font-semibold shadow-lg shadow-primary/20"
                >
                   {isLoading ? 'Analyzing...' : 'Analyze Logs'}
                </button>
              </motion.div>
            )}

            {activeTab === 'api' && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-8">
                <div className="p-6 rounded-2xl bg-secondary/30 border border-border flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold mb-1">Microservice API Integration</h3>
                    <p className="text-xs text-muted-foreground">Secure your requests with a unique API key</p>
                  </div>
                  <button 
                    onClick={generateApiKey}
                    className="bg-white text-black px-6 py-2.5 rounded-lg text-sm font-bold hover:bg-white/90 transition-colors"
                  >
                    Generate API Key
                  </button>
                </div>

                {apiKey && (
                  <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between">
                    <span className="font-mono text-emerald-500 text-sm">{apiKey}</span>
                    <button onClick={() => { navigator.clipboard.writeText(apiKey); toast.success('API Key Copied'); }} className="text-emerald-500 hover:scale-110 transition-transform">
                      <Copy size={18} />
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <h4 className="flex items-center gap-2 text-sm font-semibold opacity-80"><TerminalSquare size={16} /> Python (requests)</h4>
                    <CodeBlock language="python" code={`import requests\n\nurl = "http://localhost:8000/logs/ingest-log"\nheaders = {"X-API-Key": "${apiKey || 'YOUR_KEY_HERE'}"}\ndata = {\n  "service": "web-01",\n  "message": "Internal Server Error",\n  "level": "ERROR"\n}\n\nresponse = requests.post(url, json=data, headers=headers)\nprint(response.json())`} />
                  </div>
                  <div className="space-y-4">
                    <h4 className="flex items-center gap-2 text-sm font-semibold opacity-80"><Code size={16} /> Node.js (axios)</h4>
                    <CodeBlock language="javascript" code={`const axios = require('axios');\n\nconst sendLog = async () => {\n  const res = await axios.post('http://localhost:8000/logs/ingest-log', {\n    service: 'web-01',\n    message: 'Memory threshold exceeded',\n    level: 'CRITICAL'\n  }, {\n    headers: { 'X-API-Key': '${apiKey || 'YOUR_KEY_HERE'}' }\n  });\n  console.log(res.data);\n};`} />
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'external' && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="max-w-xl mx-auto py-12 text-center space-y-4">
                <div className="w-16 h-16 bg-blue-500/10 rounded-full flex items-center justify-center mx-auto text-blue-500">
                  <Share2 size={32} />
                </div>
                <h3 className="text-xl font-bold">Cloud Integrations</h3>
                <p className="text-muted-foreground text-sm">Directly connect AnomalyAI to your RabbitMQ, Kafka, or Webhook workflows. Coming soon in Enterprise v2.</p>
                <div className="grid grid-cols-3 gap-4 pt-8 grayscale opacity-50">
                  <div className="p-4 glass rounded-xl">Kafka</div>
                  <div className="p-4 glass rounded-xl">RabbitMQ</div>
                  <div className="p-4 glass rounded-xl">Webhooks</div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

export default Ingestion;
