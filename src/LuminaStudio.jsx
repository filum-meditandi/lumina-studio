import React, { useState, useRef, useEffect, useCallback } from 'react';

// Professional Image Editor - "Lumina Studio"
// A feature-rich, production-grade image editing application

const LuminaStudio = () => {
  // Image state
  const [image, setImage] = useState(null);
  const [originalImage, setOriginalImage] = useState(null);
  const [imageHistory, setImageHistory] = useState([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  
  // ROI state
  const [roi, setRoi] = useState({ x: 0, y: 0, w: 200, h: 150 });
  const [showRoi, setShowRoi] = useState(true);
  const [roiMode, setRoiMode] = useState('adjust'); // 'adjust', 'crop', 'mask'
  
  // Drag state
  const [dragState, setDragState] = useState({ 
    mode: null, 
    startX: 0, 
    startY: 0, 
    startRoi: null 
  });
  
  // Adjustment state
  const [adjustments, setAdjustments] = useState({
    brightness: 100,
    contrast: 100,
    saturation: 100,
    exposure: 0,
    highlights: 0,
    shadows: 0,
    whites: 0,
    blacks: 0,
    temperature: 0,
    tint: 0,
    vibrance: 0,
    clarity: 0,
    sharpness: 0,
    blur: 0,
    noise: 0,
    vignette: 0,
    grain: 0,
    hueRotate: 0,
    sepia: 0,
    invert: 0,
  });
  
  // UI state
  const [activePanel, setActivePanel] = useState('basic');
  const [previewMode, setPreviewMode] = useState('split'); // 'split', 'before', 'after', 'side'
  const [splitPosition, setSplitPosition] = useState(50);
  const [zoom, setZoom] = useState(100);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const [selectedPreset, setSelectedPreset] = useState(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportFormat, setExportFormat] = useState('png');
  const [exportQuality, setExportQuality] = useState(92);
  const [notifications, setNotifications] = useState([]);
  
  const canvasRef = useRef(null);
  const previewCanvasRef = useRef(null);
  const containerRef = useRef(null);
  const fileInputRef = useRef(null);
  
  // Presets
  const presets = [
    { name: 'Cinematic', icon: '🎬', adjustments: { contrast: 120, saturation: 85, temperature: -10, shadows: 15, blacks: -10, vignette: 25 }},
    { name: 'Vintage', icon: '📷', adjustments: { saturation: 75, sepia: 30, contrast: 90, temperature: 20, grain: 20, vignette: 30 }},
    { name: 'Noir', icon: '🖤', adjustments: { saturation: 0, contrast: 140, blacks: -20, whites: 10, vignette: 40 }},
    { name: 'Vivid', icon: '🌈', adjustments: { vibrance: 40, saturation: 130, contrast: 110, clarity: 20 }},
    { name: 'Matte', icon: '🎨', adjustments: { contrast: 85, blacks: 25, saturation: 90, highlights: -15 }},
    { name: 'Golden Hour', icon: '🌅', adjustments: { temperature: 35, tint: 10, highlights: 20, saturation: 115, vignette: 15 }},
    { name: 'Cool Blue', icon: '❄️', adjustments: { temperature: -30, tint: -5, contrast: 105, saturation: 90 }},
    { name: 'Faded', icon: '🌫️', adjustments: { contrast: 80, saturation: 70, blacks: 30, highlights: -20, grain: 15 }},
    { name: 'High Key', icon: '☀️', adjustments: { exposure: 30, highlights: 30, whites: 20, contrast: 85, saturation: 90 }},
    { name: 'Low Key', icon: '🌙', adjustments: { exposure: -20, shadows: -20, blacks: -15, contrast: 120, vignette: 35 }},
    { name: 'Cross Process', icon: '🔄', adjustments: { hueRotate: 15, saturation: 120, contrast: 130, temperature: -15 }},
    { name: 'Polaroid', icon: '📸', adjustments: { saturation: 85, contrast: 95, temperature: 15, blacks: 10, vignette: 20, grain: 10 }},
  ];
  
  // Notification system
  const addNotification = useCallback((message, type = 'info') => {
    const id = Date.now();
    setNotifications(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== id));
    }, 3000);
  }, []);
  
  // Handle file upload
  const handleFileUpload = useCallback((e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        setImage(img);
        setOriginalImage(img);
        setImageHistory([img]);
        setHistoryIndex(0);
        
        // Set initial ROI centered
        const roiSize = Math.min(img.width, img.height) * 0.4;
        setRoi({
          x: (img.width - roiSize) / 2,
          y: (img.height - roiSize) / 2,
          w: roiSize,
          h: roiSize
        });
        
        addNotification(`Loaded: ${file.name}`, 'success');
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  }, [addNotification]);
  
  // Handle drag and drop
  const handleDrop = useCallback((e) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      const input = fileInputRef.current;
      const dt = new DataTransfer();
      dt.items.add(file);
      input.files = dt.files;
      handleFileUpload({ target: input });
    }
  }, [handleFileUpload]);
  
  // Apply adjustments to canvas
  const applyAdjustments = useCallback((sourceImage, targetCanvas, applyToRoiOnly = false) => {
    if (!sourceImage || !targetCanvas) return;
    
    const ctx = targetCanvas.getContext('2d');
    targetCanvas.width = sourceImage.width;
    targetCanvas.height = sourceImage.height;
    
    // Draw original
    ctx.drawImage(sourceImage, 0, 0);
    
    // Get image data
    const imageData = ctx.getImageData(0, 0, targetCanvas.width, targetCanvas.height);
    const data = imageData.data;
    
    const adj = adjustments;
    
    // Calculate bounds
    let startX = 0, startY = 0, endX = targetCanvas.width, endY = targetCanvas.height;
    if (applyToRoiOnly && showRoi) {
      startX = Math.max(0, Math.floor(roi.x));
      startY = Math.max(0, Math.floor(roi.y));
      endX = Math.min(targetCanvas.width, Math.ceil(roi.x + roi.w));
      endY = Math.min(targetCanvas.height, Math.ceil(roi.y + roi.h));
    }
    
    // Adjustment factors
    const brightness = adj.brightness / 100;
    const contrast = adj.contrast / 100;
    const saturation = adj.saturation / 100;
    const exposure = Math.pow(2, adj.exposure / 100);
    const vibrance = adj.vibrance / 100;
    const sepia = adj.sepia / 100;
    const invert = adj.invert / 100;
    
    for (let y = startY; y < endY; y++) {
      for (let x = startX; x < endX; x++) {
        const i = (y * targetCanvas.width + x) * 4;
        
        let r = data[i];
        let g = data[i + 1];
        let b = data[i + 2];
        
        // Exposure
        r *= exposure;
        g *= exposure;
        b *= exposure;
        
        // Brightness
        r *= brightness;
        g *= brightness;
        b *= brightness;
        
        // Contrast
        r = ((r / 255 - 0.5) * contrast + 0.5) * 255;
        g = ((g / 255 - 0.5) * contrast + 0.5) * 255;
        b = ((b / 255 - 0.5) * contrast + 0.5) * 255;
        
        // Highlights & Shadows
        const luminance = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
        if (luminance > 0.5) {
          const factor = 1 + (adj.highlights / 100) * (luminance - 0.5) * 2;
          r *= factor; g *= factor; b *= factor;
        } else {
          const factor = 1 + (adj.shadows / 100) * (0.5 - luminance) * 2;
          r *= factor; g *= factor; b *= factor;
        }
        
        // Whites & Blacks
        if (luminance > 0.75) {
          r += adj.whites * luminance;
          g += adj.whites * luminance;
          b += adj.whites * luminance;
        }
        if (luminance < 0.25) {
          r += adj.blacks * (1 - luminance);
          g += adj.blacks * (1 - luminance);
          b += adj.blacks * (1 - luminance);
        }
        
        // Temperature (warm/cool)
        r += adj.temperature * 0.5;
        b -= adj.temperature * 0.5;
        
        // Tint (green/magenta)
        g += adj.tint * 0.5;
        
        // Saturation
        const gray = r * 0.299 + g * 0.587 + b * 0.114;
        r = gray + (r - gray) * saturation;
        g = gray + (g - gray) * saturation;
        b = gray + (b - gray) * saturation;
        
        // Vibrance (smart saturation)
        if (vibrance !== 0) {
          const max = Math.max(r, g, b);
          const avg = (r + g + b) / 3;
          const amt = ((max - avg) / 255) * (-vibrance * 3);
          r += (max - r) * amt;
          g += (max - g) * amt;
          b += (max - b) * amt;
        }
        
        // Sepia
        if (sepia > 0) {
          const sr = r * 0.393 + g * 0.769 + b * 0.189;
          const sg = r * 0.349 + g * 0.686 + b * 0.168;
          const sb = r * 0.272 + g * 0.534 + b * 0.131;
          r = r * (1 - sepia) + sr * sepia;
          g = g * (1 - sepia) + sg * sepia;
          b = b * (1 - sepia) + sb * sepia;
        }
        
        // Invert
        if (invert > 0) {
          r = r * (1 - invert) + (255 - r) * invert;
          g = g * (1 - invert) + (255 - g) * invert;
          b = b * (1 - invert) + (255 - b) * invert;
        }
        
        // Hue rotation
        if (adj.hueRotate !== 0) {
          const angle = adj.hueRotate * Math.PI / 180;
          const cos = Math.cos(angle);
          const sin = Math.sin(angle);
          const newR = r * (0.213 + cos * 0.787 - sin * 0.213) + g * (0.715 - cos * 0.715 - sin * 0.715) + b * (0.072 - cos * 0.072 + sin * 0.928);
          const newG = r * (0.213 - cos * 0.213 + sin * 0.143) + g * (0.715 + cos * 0.285 + sin * 0.140) + b * (0.072 - cos * 0.072 - sin * 0.283);
          const newB = r * (0.213 - cos * 0.213 - sin * 0.787) + g * (0.715 - cos * 0.715 + sin * 0.715) + b * (0.072 + cos * 0.928 + sin * 0.072);
          r = newR; g = newG; b = newB;
        }
        
        // Clamp values
        data[i] = Math.max(0, Math.min(255, r));
        data[i + 1] = Math.max(0, Math.min(255, g));
        data[i + 2] = Math.max(0, Math.min(255, b));
      }
    }
    
    ctx.putImageData(imageData, 0, 0);
    
    // Apply CSS-based filters for blur, grain, etc.
    if (adj.blur > 0 || adj.grain > 0 || adj.vignette > 0) {
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = targetCanvas.width;
      tempCanvas.height = targetCanvas.height;
      const tempCtx = tempCanvas.getContext('2d');
      tempCtx.drawImage(targetCanvas, 0, 0);
      
      // Blur (simple box blur approximation for ROI)
      if (adj.blur > 0) {
        ctx.filter = `blur(${adj.blur / 10}px)`;
        if (applyToRoiOnly && showRoi) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(roi.x, roi.y, roi.w, roi.h);
          ctx.clip();
          ctx.drawImage(tempCanvas, 0, 0);
          ctx.restore();
          ctx.filter = 'none';
          // Redraw outside ROI without blur
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, targetCanvas.width, targetCanvas.height);
          ctx.rect(roi.x, roi.y, roi.w, roi.h);
          ctx.clip('evenodd');
          ctx.drawImage(tempCanvas, 0, 0);
          ctx.restore();
        } else {
          ctx.drawImage(tempCanvas, 0, 0);
        }
        ctx.filter = 'none';
      }
      
      // Grain
      if (adj.grain > 0) {
        const grainAmount = adj.grain / 100 * 50;
        const grainData = ctx.getImageData(0, 0, targetCanvas.width, targetCanvas.height);
        for (let i = 0; i < grainData.data.length; i += 4) {
          const noise = (Math.random() - 0.5) * grainAmount;
          grainData.data[i] += noise;
          grainData.data[i + 1] += noise;
          grainData.data[i + 2] += noise;
        }
        ctx.putImageData(grainData, 0, 0);
      }
      
      // Vignette
      if (adj.vignette > 0) {
        const gradient = ctx.createRadialGradient(
          targetCanvas.width / 2, targetCanvas.height / 2, 0,
          targetCanvas.width / 2, targetCanvas.height / 2, Math.max(targetCanvas.width, targetCanvas.height) / 1.5
        );
        gradient.addColorStop(0, 'rgba(0,0,0,0)');
        gradient.addColorStop(1, `rgba(0,0,0,${adj.vignette / 100})`);
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, targetCanvas.width, targetCanvas.height);
      }
    }
  }, [adjustments, roi, showRoi]);
  
  // Render preview
  useEffect(() => {
    if (!image || !previewCanvasRef.current) return;
    applyAdjustments(image, previewCanvasRef.current, roiMode === 'adjust');
  }, [image, adjustments, roi, showRoi, roiMode, applyAdjustments]);
  
  // ROI mouse handlers
  const handleMouseDown = useCallback((e) => {
    if (!image || !containerRef.current) return;
    
    const rect = containerRef.current.getBoundingClientRect();
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;
    
    // Check corners for resize
    const handleSize = 15;
    const corners = {
      nw: { x: roi.x, y: roi.y },
      ne: { x: roi.x + roi.w, y: roi.y },
      sw: { x: roi.x, y: roi.y + roi.h },
      se: { x: roi.x + roi.w, y: roi.y + roi.h },
    };
    
    for (const [corner, pos] of Object.entries(corners)) {
      if (Math.abs(x - pos.x) < handleSize && Math.abs(y - pos.y) < handleSize) {
        setDragState({ mode: `resize-${corner}`, startX: x, startY: y, startRoi: { ...roi } });
        return;
      }
    }
    
    // Check edges for resize
    if (Math.abs(x - roi.x) < handleSize && y > roi.y && y < roi.y + roi.h) {
      setDragState({ mode: 'resize-w', startX: x, startY: y, startRoi: { ...roi } });
      return;
    }
    if (Math.abs(x - (roi.x + roi.w)) < handleSize && y > roi.y && y < roi.y + roi.h) {
      setDragState({ mode: 'resize-e', startX: x, startY: y, startRoi: { ...roi } });
      return;
    }
    if (Math.abs(y - roi.y) < handleSize && x > roi.x && x < roi.x + roi.w) {
      setDragState({ mode: 'resize-n', startX: x, startY: y, startRoi: { ...roi } });
      return;
    }
    if (Math.abs(y - (roi.y + roi.h)) < handleSize && x > roi.x && x < roi.x + roi.w) {
      setDragState({ mode: 'resize-s', startX: x, startY: y, startRoi: { ...roi } });
      return;
    }
    
    // Check inside ROI for move
    if (x >= roi.x && x <= roi.x + roi.w && y >= roi.y && y <= roi.y + roi.h) {
      setDragState({ mode: 'move', startX: x, startY: y, startRoi: { ...roi } });
    }
  }, [image, roi]);
  
  const handleMouseMove = useCallback((e) => {
    if (!dragState.mode || !containerRef.current || !previewCanvasRef.current) return;
    
    const rect = containerRef.current.getBoundingClientRect();
    const canvas = previewCanvasRef.current;
    
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;
    
    const dx = x - dragState.startX;
    const dy = y - dragState.startY;
    const startRoi = dragState.startRoi;
    
    let newRoi = { ...roi };
    
    switch (dragState.mode) {
      case 'move':
        newRoi.x = Math.max(0, Math.min(canvas.width - roi.w, startRoi.x + dx));
        newRoi.y = Math.max(0, Math.min(canvas.height - roi.h, startRoi.y + dy));
        break;
      case 'resize-se':
        newRoi.w = Math.max(20, startRoi.w + dx);
        newRoi.h = Math.max(20, startRoi.h + dy);
        break;
      case 'resize-sw':
        newRoi.x = startRoi.x + dx;
        newRoi.w = Math.max(20, startRoi.w - dx);
        newRoi.h = Math.max(20, startRoi.h + dy);
        break;
      case 'resize-ne':
        newRoi.y = startRoi.y + dy;
        newRoi.w = Math.max(20, startRoi.w + dx);
        newRoi.h = Math.max(20, startRoi.h - dy);
        break;
      case 'resize-nw':
        newRoi.x = startRoi.x + dx;
        newRoi.y = startRoi.y + dy;
        newRoi.w = Math.max(20, startRoi.w - dx);
        newRoi.h = Math.max(20, startRoi.h - dy);
        break;
      case 'resize-n':
        newRoi.y = startRoi.y + dy;
        newRoi.h = Math.max(20, startRoi.h - dy);
        break;
      case 'resize-s':
        newRoi.h = Math.max(20, startRoi.h + dy);
        break;
      case 'resize-w':
        newRoi.x = startRoi.x + dx;
        newRoi.w = Math.max(20, startRoi.w - dx);
        break;
      case 'resize-e':
        newRoi.w = Math.max(20, startRoi.w + dx);
        break;
    }
    
    // Clamp to canvas bounds
    newRoi.x = Math.max(0, newRoi.x);
    newRoi.y = Math.max(0, newRoi.y);
    newRoi.w = Math.min(canvas.width - newRoi.x, newRoi.w);
    newRoi.h = Math.min(canvas.height - newRoi.y, newRoi.h);
    
    setRoi(newRoi);
  }, [dragState, roi]);
  
  const handleMouseUp = useCallback(() => {
    setDragState({ mode: null, startX: 0, startY: 0, startRoi: null });
  }, []);
  
  // Split view drag
  const handleSplitDrag = useCallback((e) => {
    if (!isDraggingSplit || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const pos = ((e.clientX - rect.left) / rect.width) * 100;
    setSplitPosition(Math.max(0, Math.min(100, pos)));
  }, [isDraggingSplit]);
  
  // Reset adjustments
  const resetAdjustments = useCallback(() => {
    setAdjustments({
      brightness: 100, contrast: 100, saturation: 100, exposure: 0,
      highlights: 0, shadows: 0, whites: 0, blacks: 0,
      temperature: 0, tint: 0, vibrance: 0, clarity: 0,
      sharpness: 0, blur: 0, noise: 0, vignette: 0, grain: 0,
      hueRotate: 0, sepia: 0, invert: 0,
    });
    setSelectedPreset(null);
    addNotification('Adjustments reset', 'info');
  }, [addNotification]);
  
  // Apply preset
  const applyPreset = useCallback((preset) => {
    setAdjustments(prev => ({
      brightness: 100, contrast: 100, saturation: 100, exposure: 0,
      highlights: 0, shadows: 0, whites: 0, blacks: 0,
      temperature: 0, tint: 0, vibrance: 0, clarity: 0,
      sharpness: 0, blur: 0, noise: 0, vignette: 0, grain: 0,
      hueRotate: 0, sepia: 0, invert: 0,
      ...preset.adjustments
    }));
    setSelectedPreset(preset.name);
    addNotification(`Applied: ${preset.name}`, 'success');
  }, [addNotification]);
  
  // Export image
  const exportImage = useCallback(() => {
    if (!previewCanvasRef.current) return;
    
    const link = document.createElement('a');
    const mimeType = exportFormat === 'jpg' ? 'image/jpeg' : 'image/png';
    link.download = `lumina-export.${exportFormat}`;
    link.href = previewCanvasRef.current.toDataURL(mimeType, exportQuality / 100);
    link.click();
    
    setShowExportModal(false);
    addNotification('Image exported successfully!', 'success');
  }, [exportFormat, exportQuality, addNotification]);
  
  // Export ROI only
  const exportRoi = useCallback(() => {
    if (!previewCanvasRef.current) return;
    
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = roi.w;
    tempCanvas.height = roi.h;
    const ctx = tempCanvas.getContext('2d');
    ctx.drawImage(previewCanvasRef.current, roi.x, roi.y, roi.w, roi.h, 0, 0, roi.w, roi.h);
    
    const link = document.createElement('a');
    link.download = `lumina-roi-export.${exportFormat}`;
    link.href = tempCanvas.toDataURL(exportFormat === 'jpg' ? 'image/jpeg' : 'image/png', exportQuality / 100);
    link.click();
    
    addNotification('ROI exported successfully!', 'success');
  }, [roi, exportFormat, exportQuality, addNotification]);
  
  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'r' && !e.ctrlKey && !e.metaKey) setShowRoi(v => !v);
      if (e.key === '0' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); setZoom(100); }
      if (e.key === '=' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); setZoom(z => Math.min(400, z + 25)); }
      if (e.key === '-' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); setZoom(z => Math.max(25, z - 25)); }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);
  
  // Slider component
  const Slider = ({ label, value, onChange, min, max, unit = '', icon }) => (
    <div className="slider-group">
      <div className="slider-header">
        <span className="slider-icon">{icon}</span>
        <span className="slider-label">{label}</span>
        <span className="slider-value">{value}{unit}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="slider"
      />
    </div>
  );
  
  return (
    <div 
      className="lumina-studio"
      onMouseMove={(e) => { handleMouseMove(e); handleSplitDrag(e); }}
      onMouseUp={() => { handleMouseUp(); setIsDraggingSplit(false); }}
      onMouseLeave={() => { handleMouseUp(); setIsDraggingSplit(false); }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,100..1000;1,9..40,100..1000&family=JetBrains+Mono:wght@400;500&display=swap');
        
        * { box-sizing: border-box; margin: 0; padding: 0; }
        
        .lumina-studio {
          --bg-primary: #0a0a0b;
          --bg-secondary: #121214;
          --bg-tertiary: #1a1a1d;
          --bg-elevated: #222225;
          --accent: #6366f1;
          --accent-hover: #818cf8;
          --accent-glow: rgba(99, 102, 241, 0.3);
          --text-primary: #fafafa;
          --text-secondary: #a1a1aa;
          --text-muted: #71717a;
          --border: #27272a;
          --success: #22c55e;
          --warning: #f59e0b;
          --error: #ef4444;
          
          font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif;
          background: var(--bg-primary);
          color: var(--text-primary);
          height: 100vh;
          display: grid;
          grid-template-rows: 56px 1fr;
          grid-template-columns: 280px 1fr 320px;
          overflow: hidden;
          user-select: none;
        }
        
        /* Header */
        .header {
          grid-column: 1 / -1;
          background: var(--bg-secondary);
          border-bottom: 1px solid var(--border);
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0 20px;
          gap: 20px;
        }
        
        .logo {
          display: flex;
          align-items: center;
          gap: 12px;
          font-weight: 600;
          font-size: 18px;
          letter-spacing: -0.02em;
        }
        
        .logo-icon {
          width: 32px;
          height: 32px;
          background: linear-gradient(135deg, var(--accent), #a855f7);
          border-radius: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 18px;
        }
        
        .header-center {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        
        .view-btn {
          padding: 8px 16px;
          background: transparent;
          border: 1px solid var(--border);
          border-radius: 6px;
          color: var(--text-secondary);
          font-size: 13px;
          cursor: pointer;
          transition: all 0.2s;
          font-family: inherit;
        }
        
        .view-btn:hover { border-color: var(--text-muted); color: var(--text-primary); }
        .view-btn.active { background: var(--accent); border-color: var(--accent); color: white; }
        
        .header-actions {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        
        .zoom-control {
          display: flex;
          align-items: center;
          gap: 8px;
          background: var(--bg-tertiary);
          padding: 4px 12px;
          border-radius: 6px;
          font-size: 13px;
          color: var(--text-secondary);
        }
        
        .zoom-btn {
          width: 24px;
          height: 24px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: none;
          border: none;
          color: var(--text-secondary);
          cursor: pointer;
          border-radius: 4px;
        }
        
        .zoom-btn:hover { background: var(--bg-elevated); color: var(--text-primary); }
        
        .btn {
          padding: 10px 20px;
          background: var(--accent);
          border: none;
          border-radius: 8px;
          color: white;
          font-size: 14px;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.2s;
          font-family: inherit;
          display: flex;
          align-items: center;
          gap: 8px;
        }
        
        .btn:hover { background: var(--accent-hover); transform: translateY(-1px); }
        .btn-secondary { background: var(--bg-tertiary); }
        .btn-secondary:hover { background: var(--bg-elevated); }
        
        /* Sidebar */
        .sidebar-left {
          background: var(--bg-secondary);
          border-right: 1px solid var(--border);
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }
        
        .preset-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 8px;
          padding: 16px;
          overflow-y: auto;
        }
        
        .preset-card {
          background: var(--bg-tertiary);
          border: 1px solid var(--border);
          border-radius: 10px;
          padding: 12px;
          cursor: pointer;
          transition: all 0.2s;
          text-align: center;
        }
        
        .preset-card:hover { border-color: var(--accent); transform: translateY(-2px); }
        .preset-card.active { border-color: var(--accent); background: rgba(99, 102, 241, 0.1); }
        
        .preset-icon { font-size: 24px; margin-bottom: 6px; }
        .preset-name { font-size: 12px; color: var(--text-secondary); }
        
        .section-title {
          padding: 16px;
          font-size: 11px;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: var(--text-muted);
          border-bottom: 1px solid var(--border);
        }
        
        /* Main canvas area */
        .canvas-area {
          background: var(--bg-primary);
          display: flex;
          align-items: center;
          justify-content: center;
          position: relative;
          overflow: hidden;
        }
        
        .canvas-container {
          position: relative;
          max-width: 90%;
          max-height: 90%;
          box-shadow: 0 25px 80px -20px rgba(0, 0, 0, 0.8);
          border-radius: 4px;
          overflow: hidden;
        }
        
        .preview-canvas {
          display: block;
          width: 100%;
          height: auto;
        }
        
        .roi-overlay {
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          pointer-events: none;
        }
        
        .roi-mask {
          position: absolute;
          background: rgba(0, 0, 0, 0.5);
        }
        
        .roi-frame {
          position: absolute;
          border: 2px dashed rgba(99, 102, 241, 0.8);
          pointer-events: auto;
          cursor: move;
        }
        
        .roi-handle {
          position: absolute;
          width: 12px;
          height: 12px;
          background: var(--accent);
          border: 2px solid white;
          border-radius: 2px;
          pointer-events: auto;
        }
        
        .roi-handle.nw { top: -6px; left: -6px; cursor: nwse-resize; }
        .roi-handle.ne { top: -6px; right: -6px; cursor: nesw-resize; }
        .roi-handle.sw { bottom: -6px; left: -6px; cursor: nesw-resize; }
        .roi-handle.se { bottom: -6px; right: -6px; cursor: nwse-resize; }
        
        .roi-dimensions {
          position: absolute;
          bottom: -28px;
          left: 50%;
          transform: translateX(-50%);
          background: var(--bg-elevated);
          padding: 4px 10px;
          border-radius: 4px;
          font-size: 11px;
          font-family: 'JetBrains Mono', monospace;
          color: var(--text-secondary);
          white-space: nowrap;
        }
        
        .split-line {
          position: absolute;
          top: 0;
          bottom: 0;
          width: 4px;
          background: var(--accent);
          cursor: ew-resize;
          z-index: 10;
        }
        
        .split-handle {
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          width: 32px;
          height: 32px;
          background: var(--accent);
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 14px;
          color: white;
          box-shadow: 0 4px 12px rgba(99, 102, 241, 0.4);
        }
        
        .upload-zone {
          border: 2px dashed var(--border);
          border-radius: 16px;
          padding: 60px;
          text-align: center;
          cursor: pointer;
          transition: all 0.3s;
        }
        
        .upload-zone:hover { border-color: var(--accent); background: rgba(99, 102, 241, 0.05); }
        
        .upload-icon {
          font-size: 48px;
          margin-bottom: 16px;
          opacity: 0.6;
        }
        
        .upload-text { color: var(--text-secondary); font-size: 16px; }
        .upload-hint { color: var(--text-muted); font-size: 13px; margin-top: 8px; }
        
        /* Right sidebar */
        .sidebar-right {
          background: var(--bg-secondary);
          border-left: 1px solid var(--border);
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }
        
        .panel-tabs {
          display: flex;
          border-bottom: 1px solid var(--border);
        }
        
        .panel-tab {
          flex: 1;
          padding: 14px;
          background: none;
          border: none;
          color: var(--text-muted);
          font-size: 12px;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.2s;
          font-family: inherit;
          text-transform: uppercase;
          letter-spacing: 0.03em;
        }
        
        .panel-tab:hover { color: var(--text-secondary); }
        .panel-tab.active { color: var(--accent); border-bottom: 2px solid var(--accent); margin-bottom: -1px; }
        
        .panel-content {
          flex: 1;
          overflow-y: auto;
          padding: 16px;
        }
        
        .slider-group {
          margin-bottom: 20px;
        }
        
        .slider-header {
          display: flex;
          align-items: center;
          margin-bottom: 8px;
          gap: 8px;
        }
        
        .slider-icon { font-size: 14px; opacity: 0.7; }
        .slider-label { flex: 1; font-size: 13px; color: var(--text-secondary); }
        .slider-value { font-family: 'JetBrains Mono', monospace; font-size: 12px; color: var(--text-muted); min-width: 40px; text-align: right; }
        
        .slider {
          width: 100%;
          height: 4px;
          background: var(--bg-tertiary);
          border-radius: 2px;
          appearance: none;
          cursor: pointer;
        }
        
        .slider::-webkit-slider-thumb {
          appearance: none;
          width: 14px;
          height: 14px;
          background: var(--accent);
          border-radius: 50%;
          cursor: grab;
          transition: transform 0.15s, box-shadow 0.15s;
        }
        
        .slider::-webkit-slider-thumb:hover {
          transform: scale(1.2);
          box-shadow: 0 0 0 6px var(--accent-glow);
        }
        
        .slider:active::-webkit-slider-thumb { cursor: grabbing; }
        
        .divider {
          height: 1px;
          background: var(--border);
          margin: 24px 0;
        }
        
        .roi-controls {
          background: var(--bg-tertiary);
          border-radius: 10px;
          padding: 16px;
          margin-bottom: 20px;
        }
        
        .roi-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 12px;
        }
        
        .roi-title {
          font-size: 13px;
          font-weight: 500;
          display: flex;
          align-items: center;
          gap: 8px;
        }
        
        .toggle {
          width: 40px;
          height: 22px;
          background: var(--bg-elevated);
          border-radius: 11px;
          position: relative;
          cursor: pointer;
          transition: background 0.2s;
        }
        
        .toggle.active { background: var(--accent); }
        
        .toggle::after {
          content: '';
          position: absolute;
          width: 18px;
          height: 18px;
          background: white;
          border-radius: 50%;
          top: 2px;
          left: 2px;
          transition: transform 0.2s;
        }
        
        .toggle.active::after { transform: translateX(18px); }
        
        .roi-mode-btns {
          display: flex;
          gap: 6px;
        }
        
        .roi-mode-btn {
          flex: 1;
          padding: 8px;
          background: var(--bg-elevated);
          border: 1px solid transparent;
          border-radius: 6px;
          color: var(--text-muted);
          font-size: 11px;
          cursor: pointer;
          transition: all 0.2s;
          font-family: inherit;
        }
        
        .roi-mode-btn:hover { color: var(--text-secondary); }
        .roi-mode-btn.active { border-color: var(--accent); color: var(--accent); background: rgba(99, 102, 241, 0.1); }
        
        .action-buttons {
          display: flex;
          flex-direction: column;
          gap: 8px;
          padding: 16px;
          border-top: 1px solid var(--border);
          margin-top: auto;
        }
        
        .action-btn {
          padding: 12px;
          background: var(--bg-tertiary);
          border: 1px solid var(--border);
          border-radius: 8px;
          color: var(--text-primary);
          font-size: 13px;
          cursor: pointer;
          transition: all 0.2s;
          font-family: inherit;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
        }
        
        .action-btn:hover { border-color: var(--accent); background: var(--bg-elevated); }
        .action-btn.primary { background: var(--accent); border-color: var(--accent); }
        .action-btn.primary:hover { background: var(--accent-hover); }
        .action-btn.danger { color: var(--error); }
        .action-btn.danger:hover { background: rgba(239, 68, 68, 0.1); border-color: var(--error); }
        
        /* Export Modal */
        .modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.8);
          backdrop-filter: blur(8px);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 100;
        }
        
        .modal {
          background: var(--bg-secondary);
          border-radius: 16px;
          padding: 32px;
          width: 400px;
          border: 1px solid var(--border);
        }
        
        .modal-title {
          font-size: 20px;
          font-weight: 600;
          margin-bottom: 24px;
        }
        
        .form-group {
          margin-bottom: 20px;
        }
        
        .form-label {
          display: block;
          font-size: 13px;
          color: var(--text-secondary);
          margin-bottom: 8px;
        }
        
        .format-btns {
          display: flex;
          gap: 8px;
        }
        
        .format-btn {
          flex: 1;
          padding: 12px;
          background: var(--bg-tertiary);
          border: 1px solid var(--border);
          border-radius: 8px;
          color: var(--text-secondary);
          font-size: 14px;
          cursor: pointer;
          transition: all 0.2s;
          font-family: inherit;
        }
        
        .format-btn:hover { border-color: var(--text-muted); }
        .format-btn.active { border-color: var(--accent); color: var(--accent); background: rgba(99, 102, 241, 0.1); }
        
        .modal-actions {
          display: flex;
          gap: 12px;
          margin-top: 28px;
        }
        
        .modal-actions .btn { flex: 1; justify-content: center; }
        
        /* Notifications */
        .notifications {
          position: fixed;
          bottom: 24px;
          right: 24px;
          display: flex;
          flex-direction: column;
          gap: 8px;
          z-index: 200;
        }
        
        .notification {
          background: var(--bg-elevated);
          border: 1px solid var(--border);
          border-radius: 10px;
          padding: 14px 20px;
          display: flex;
          align-items: center;
          gap: 10px;
          animation: slideIn 0.3s ease;
          font-size: 14px;
        }
        
        .notification.success { border-left: 3px solid var(--success); }
        .notification.error { border-left: 3px solid var(--error); }
        .notification.info { border-left: 3px solid var(--accent); }
        
        @keyframes slideIn {
          from { opacity: 0; transform: translateX(20px); }
          to { opacity: 1; transform: translateX(0); }
        }
        
        /* Scrollbar */
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: var(--border); border-radius: 3px; }
        ::-webkit-scrollbar-thumb:hover { background: var(--text-muted); }
        
        /* File input hidden */
        .hidden-input { display: none; }
      `}</style>
      
      {/* Header */}
      <header className="header">
        <div className="logo">
          <div className="logo-icon">✦</div>
          <span>Lumina Studio</span>
        </div>
        
        <div className="header-center">
          <button 
            className={`view-btn ${previewMode === 'split' ? 'active' : ''}`}
            onClick={() => setPreviewMode('split')}
          >
            Split View
          </button>
          <button 
            className={`view-btn ${previewMode === 'before' ? 'active' : ''}`}
            onClick={() => setPreviewMode('before')}
          >
            Before
          </button>
          <button 
            className={`view-btn ${previewMode === 'after' ? 'active' : ''}`}
            onClick={() => setPreviewMode('after')}
          >
            After
          </button>
        </div>
        
        <div className="header-actions">
          <div className="zoom-control">
            <button className="zoom-btn" onClick={() => setZoom(z => Math.max(25, z - 25))}>−</button>
            <span>{zoom}%</span>
            <button className="zoom-btn" onClick={() => setZoom(z => Math.min(400, z + 25))}>+</button>
          </div>
          <button className="btn" onClick={() => setShowExportModal(true)}>
            ↓ Export
          </button>
        </div>
      </header>
      
      {/* Left Sidebar - Presets */}
      <aside className="sidebar-left">
        <div className="section-title">Presets</div>
        <div className="preset-grid">
          {presets.map((preset) => (
            <div 
              key={preset.name}
              className={`preset-card ${selectedPreset === preset.name ? 'active' : ''}`}
              onClick={() => applyPreset(preset)}
            >
              <div className="preset-icon">{preset.icon}</div>
              <div className="preset-name">{preset.name}</div>
            </div>
          ))}
        </div>
      </aside>
      
      {/* Main Canvas Area */}
      <main className="canvas-area">
        {!image ? (
          <div 
            className="upload-zone"
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
          >
            <div className="upload-icon">📷</div>
            <div className="upload-text">Drop an image here or click to upload</div>
            <div className="upload-hint">Supports PNG, JPG, WebP</div>
          </div>
        ) : (
          <div 
            ref={containerRef}
            className="canvas-container"
            style={{ transform: `scale(${zoom / 100})` }}
            onMouseDown={handleMouseDown}
          >
            <canvas 
              ref={previewCanvasRef} 
              className="preview-canvas"
              style={{
                clipPath: previewMode === 'split' 
                  ? `inset(0 ${100 - splitPosition}% 0 0)` 
                  : previewMode === 'before' 
                    ? 'inset(0 100% 0 0)' 
                    : 'none'
              }}
            />
            
            {previewMode === 'split' && (
              <canvas 
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: '100%',
                  clipPath: `inset(0 0 0 ${splitPosition}%)`
                }}
                ref={(el) => {
                  if (el && originalImage) {
                    el.width = originalImage.width;
                    el.height = originalImage.height;
                    const ctx = el.getContext('2d');
                    ctx.drawImage(originalImage, 0, 0);
                  }
                }}
              />
            )}
            
            {previewMode === 'before' && originalImage && (
              <canvas 
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: '100%',
                }}
                ref={(el) => {
                  if (el) {
                    el.width = originalImage.width;
                    el.height = originalImage.height;
                    const ctx = el.getContext('2d');
                    ctx.drawImage(originalImage, 0, 0);
                  }
                }}
              />
            )}
            
            {previewMode === 'split' && (
              <div 
                className="split-line"
                style={{ left: `${splitPosition}%` }}
                onMouseDown={() => setIsDraggingSplit(true)}
              >
                <div className="split-handle">⇔</div>
              </div>
            )}
            
            {/* ROI Overlay */}
            {showRoi && image && previewCanvasRef.current && (
              <div className="roi-overlay">
                {/* Darkened areas outside ROI */}
                <div className="roi-mask" style={{ top: 0, left: 0, right: 0, height: `${(roi.y / image.height) * 100}%` }} />
                <div className="roi-mask" style={{ bottom: 0, left: 0, right: 0, height: `${((image.height - roi.y - roi.h) / image.height) * 100}%` }} />
                <div className="roi-mask" style={{ 
                  top: `${(roi.y / image.height) * 100}%`, 
                  left: 0, 
                  width: `${(roi.x / image.width) * 100}%`,
                  height: `${(roi.h / image.height) * 100}%`
                }} />
                <div className="roi-mask" style={{ 
                  top: `${(roi.y / image.height) * 100}%`, 
                  right: 0, 
                  width: `${((image.width - roi.x - roi.w) / image.width) * 100}%`,
                  height: `${(roi.h / image.height) * 100}%`
                }} />
                
                {/* ROI Frame */}
                <div 
                  className="roi-frame"
                  style={{
                    left: `${(roi.x / image.width) * 100}%`,
                    top: `${(roi.y / image.height) * 100}%`,
                    width: `${(roi.w / image.width) * 100}%`,
                    height: `${(roi.h / image.height) * 100}%`,
                  }}
                >
                  <div className="roi-handle nw" />
                  <div className="roi-handle ne" />
                  <div className="roi-handle sw" />
                  <div className="roi-handle se" />
                  <div className="roi-dimensions">
                    {Math.round(roi.w)} × {Math.round(roi.h)} px
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
        
        <input 
          ref={fileInputRef}
          type="file" 
          accept="image/*"
          className="hidden-input"
          onChange={handleFileUpload}
        />
      </main>
      
      {/* Right Sidebar - Adjustments */}
      <aside className="sidebar-right">
        <div className="panel-tabs">
          <button 
            className={`panel-tab ${activePanel === 'basic' ? 'active' : ''}`}
            onClick={() => setActivePanel('basic')}
          >
            Basic
          </button>
          <button 
            className={`panel-tab ${activePanel === 'color' ? 'active' : ''}`}
            onClick={() => setActivePanel('color')}
          >
            Color
          </button>
          <button 
            className={`panel-tab ${activePanel === 'effects' ? 'active' : ''}`}
            onClick={() => setActivePanel('effects')}
          >
            Effects
          </button>
        </div>
        
        <div className="panel-content">
          {/* ROI Controls */}
          <div className="roi-controls">
            <div className="roi-header">
              <span className="roi-title">
                ⬚ Region of Interest
              </span>
              <div 
                className={`toggle ${showRoi ? 'active' : ''}`}
                onClick={() => setShowRoi(!showRoi)}
              />
            </div>
            <div className="roi-mode-btns">
              <button 
                className={`roi-mode-btn ${roiMode === 'adjust' ? 'active' : ''}`}
                onClick={() => setRoiMode('adjust')}
              >
                Adjust
              </button>
              <button 
                className={`roi-mode-btn ${roiMode === 'crop' ? 'active' : ''}`}
                onClick={() => setRoiMode('crop')}
              >
                Crop
              </button>
              <button 
                className={`roi-mode-btn ${roiMode === 'mask' ? 'active' : ''}`}
                onClick={() => setRoiMode('mask')}
              >
                Mask
              </button>
            </div>
          </div>
          
          {activePanel === 'basic' && (
            <>
              <Slider 
                label="Exposure" icon="☀️"
                value={adjustments.exposure} onChange={(v) => setAdjustments(a => ({...a, exposure: v}))}
                min={-100} max={100}
              />
              <Slider 
                label="Brightness" icon="💡"
                value={adjustments.brightness} onChange={(v) => setAdjustments(a => ({...a, brightness: v}))}
                min={20} max={200} unit="%"
              />
              <Slider 
                label="Contrast" icon="◐"
                value={adjustments.contrast} onChange={(v) => setAdjustments(a => ({...a, contrast: v}))}
                min={20} max={200} unit="%"
              />
              <div className="divider" />
              <Slider 
                label="Highlights" icon="▲"
                value={adjustments.highlights} onChange={(v) => setAdjustments(a => ({...a, highlights: v}))}
                min={-100} max={100}
              />
              <Slider 
                label="Shadows" icon="▼"
                value={adjustments.shadows} onChange={(v) => setAdjustments(a => ({...a, shadows: v}))}
                min={-100} max={100}
              />
              <Slider 
                label="Whites" icon="□"
                value={adjustments.whites} onChange={(v) => setAdjustments(a => ({...a, whites: v}))}
                min={-100} max={100}
              />
              <Slider 
                label="Blacks" icon="■"
                value={adjustments.blacks} onChange={(v) => setAdjustments(a => ({...a, blacks: v}))}
                min={-100} max={100}
              />
            </>
          )}
          
          {activePanel === 'color' && (
            <>
              <Slider 
                label="Temperature" icon="🌡️"
                value={adjustments.temperature} onChange={(v) => setAdjustments(a => ({...a, temperature: v}))}
                min={-100} max={100}
              />
              <Slider 
                label="Tint" icon="🎨"
                value={adjustments.tint} onChange={(v) => setAdjustments(a => ({...a, tint: v}))}
                min={-100} max={100}
              />
              <div className="divider" />
              <Slider 
                label="Saturation" icon="🌈"
                value={adjustments.saturation} onChange={(v) => setAdjustments(a => ({...a, saturation: v}))}
                min={0} max={200} unit="%"
              />
              <Slider 
                label="Vibrance" icon="✨"
                value={adjustments.vibrance} onChange={(v) => setAdjustments(a => ({...a, vibrance: v}))}
                min={-100} max={100}
              />
              <Slider 
                label="Hue Rotate" icon="🔄"
                value={adjustments.hueRotate} onChange={(v) => setAdjustments(a => ({...a, hueRotate: v}))}
                min={-180} max={180} unit="°"
              />
              <div className="divider" />
              <Slider 
                label="Sepia" icon="📜"
                value={adjustments.sepia} onChange={(v) => setAdjustments(a => ({...a, sepia: v}))}
                min={0} max={100} unit="%"
              />
              <Slider 
                label="Invert" icon="◑"
                value={adjustments.invert} onChange={(v) => setAdjustments(a => ({...a, invert: v}))}
                min={0} max={100} unit="%"
              />
            </>
          )}
          
          {activePanel === 'effects' && (
            <>
              <Slider 
                label="Sharpness" icon="△"
                value={adjustments.sharpness} onChange={(v) => setAdjustments(a => ({...a, sharpness: v}))}
                min={0} max={100}
              />
              <Slider 
                label="Clarity" icon="◇"
                value={adjustments.clarity} onChange={(v) => setAdjustments(a => ({...a, clarity: v}))}
                min={-100} max={100}
              />
              <Slider 
                label="Blur" icon="○"
                value={adjustments.blur} onChange={(v) => setAdjustments(a => ({...a, blur: v}))}
                min={0} max={100}
              />
              <div className="divider" />
              <Slider 
                label="Vignette" icon="⬡"
                value={adjustments.vignette} onChange={(v) => setAdjustments(a => ({...a, vignette: v}))}
                min={0} max={100} unit="%"
              />
              <Slider 
                label="Grain" icon="▤"
                value={adjustments.grain} onChange={(v) => setAdjustments(a => ({...a, grain: v}))}
                min={0} max={100} unit="%"
              />
            </>
          )}
        </div>
        
        <div className="action-buttons">
          <button className="action-btn primary" onClick={exportRoi}>
            ↓ Export ROI
          </button>
          <button className="action-btn danger" onClick={resetAdjustments}>
            ↺ Reset All
          </button>
        </div>
      </aside>
      
      {/* Export Modal */}
      {showExportModal && (
        <div className="modal-overlay" onClick={() => setShowExportModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-title">Export Image</div>
            
            <div className="form-group">
              <div className="form-label">Format</div>
              <div className="format-btns">
                <button 
                  className={`format-btn ${exportFormat === 'png' ? 'active' : ''}`}
                  onClick={() => setExportFormat('png')}
                >
                  PNG
                </button>
                <button 
                  className={`format-btn ${exportFormat === 'jpg' ? 'active' : ''}`}
                  onClick={() => setExportFormat('jpg')}
                >
                  JPG
                </button>
                <button 
                  className={`format-btn ${exportFormat === 'webp' ? 'active' : ''}`}
                  onClick={() => setExportFormat('webp')}
                >
                  WebP
                </button>
              </div>
            </div>
            
            {exportFormat !== 'png' && (
              <Slider 
                label="Quality" icon="⚙️"
                value={exportQuality} onChange={setExportQuality}
                min={10} max={100} unit="%"
              />
            )}
            
            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={() => setShowExportModal(false)}>
                Cancel
              </button>
              <button className="btn" onClick={exportImage}>
                Export
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* Notifications */}
      <div className="notifications">
        {notifications.map((n) => (
          <div key={n.id} className={`notification ${n.type}`}>
            {n.type === 'success' && '✓'}
            {n.type === 'error' && '✕'}
            {n.type === 'info' && 'ℹ'}
            {n.message}
          </div>
        ))}
      </div>
    </div>
  );
};

export default LuminaStudio;
