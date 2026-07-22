import React, { useState } from 'react';
import { Network, Database, Cpu } from 'lucide-react';

export default function ServiceDependencyGraph({ alerts = [], onSelectService, selectedService }) {
  const [hoveredNode, setHoveredNode] = useState(null);

  const getServiceHealth = (serviceName) => {
    const serviceAlerts = alerts.filter(a => a.service_name === serviceName && a.status === 'open');
    if (serviceAlerts.length === 0) return { status: 'healthy', color: '#059669', bg: '#ecfdf5', label: 'Healthy', count: 0 };
    const hasCritical = serviceAlerts.some(a => a.severity_label?.toLowerCase() === 'critical');
    if (hasCritical || serviceAlerts.length >= 3) {
      return { status: 'critical', color: '#e11d48', bg: '#fff1f2', label: 'Critical Alert', count: serviceAlerts.length };
    }
    return { status: 'warning', color: '#d97706', bg: '#fffbeb', label: 'Warning', count: serviceAlerts.length };
  };

  const nodes = [
    { id: 'auth-service', label: 'auth-service', x: 120, y: 80, icon: Cpu },
    { id: 'payment-service', label: 'payment-service', x: 340, y: 80, icon: Cpu },
    { id: 'order-service', label: 'order-service', x: 230, y: 180, icon: Cpu },
    { id: 'inventory-service', label: 'inventory-service', x: 120, y: 280, icon: Cpu },
    { id: 'recommendation-service', label: 'recommendation-service', x: 340, y: 280, icon: Cpu },
    { id: 'notification-service', label: 'notification-service', x: 450, y: 180, icon: Cpu },
    { id: 'database-cluster', label: 'database-cluster', x: 230, y: 360, icon: Database, isInfra: true },
  ];

  const edges = [
    { from: 'auth-service', to: 'database-cluster' },
    { from: 'payment-service', to: 'auth-service' },
    { from: 'payment-service', to: 'database-cluster' },
    { from: 'order-service', to: 'auth-service' },
    { from: 'order-service', to: 'payment-service' },
    { from: 'order-service', to: 'inventory-service' },
    { from: 'order-service', to: 'database-cluster' },
    { from: 'inventory-service', to: 'database-cluster' },
    { from: 'recommendation-service', to: 'auth-service' },
    { from: 'recommendation-service', to: 'order-service' },
    { from: 'notification-service', to: 'order-service' },
  ];

  const getNodePos = (id) => nodes.find(n => n.id === id) || { x: 0, y: 0 };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm relative overflow-hidden text-slate-900">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2 text-sky-800 font-bold text-sm">
          <Network className="w-4 h-4 text-sky-600" />
          <span>Service Dependency Graph</span>
        </div>
        <div className="flex items-center gap-4 text-xs font-mono font-semibold">
          <div className="flex items-center gap-1.5 text-emerald-700">
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>Healthy</span>
          </div>
          <div className="flex items-center gap-1.5 text-amber-700">
            <div className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            <span>Warning</span>
          </div>
          <div className="flex items-center gap-1.5 text-rose-700">
            <div className="w-2.5 h-2.5 rounded-full bg-rose-500" />
            <span>Critical</span>
          </div>
        </div>
      </div>

      <p className="text-xs text-slate-600 mb-4 font-medium">
        Interactive topology map showing real-time service health and dependencies. Click any node to filter alerts.
      </p>

      <div className="relative w-full h-[420px] bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-center">
        <svg className="w-full h-full" viewBox="0 0 560 420">
          <defs>
            <marker
              id="arrow"
              viewBox="0 0 10 10"
              refX="18"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#94a3b8" />
            </marker>
          </defs>

          {/* Edges */}
          {edges.map((edge, idx) => {
            const start = getNodePos(edge.from);
            const end = getNodePos(edge.to);
            const isHovered = hoveredNode === edge.from || hoveredNode === edge.to;
            return (
              <line
                key={idx}
                x1={start.x}
                y1={start.y}
                x2={end.x}
                y2={end.y}
                stroke={isHovered ? '#0284c7' : '#cbd5e1'}
                strokeWidth={isHovered ? '2.5' : '1.5'}
                strokeDasharray={edge.to === 'database-cluster' ? '4 4' : 'none'}
                markerEnd="url(#arrow)"
                className="transition-all duration-300"
              />
            );
          })}

          {/* Nodes */}
          {nodes.map((node) => {
            const health = getServiceHealth(node.id);
            const isSelected = selectedService === node.id;

            return (
              <g
                key={node.id}
                transform={`translate(${node.x}, ${node.y})`}
                onClick={() => onSelectService(isSelected ? '' : node.id)}
                onMouseEnter={() => setHoveredNode(node.id)}
                onMouseLeave={() => setHoveredNode(null)}
                className="cursor-pointer group"
              >
                <circle
                  r="28"
                  fill={health.color}
                  fillOpacity={isSelected ? 0.25 : 0.1}
                  stroke={health.color}
                  strokeWidth={isSelected ? '2.5' : '1'}
                  className="transition-all group-hover:scale-110"
                />

                <rect
                  x="-55"
                  y="-18"
                  width="110"
                  height="36"
                  rx="8"
                  fill="#ffffff"
                  stroke={isSelected ? '#0284c7' : health.color}
                  strokeWidth={isSelected ? '2.5' : '1.5'}
                  className="transition-all shadow-md"
                />

                <text
                  x="0"
                  y="4"
                  textAnchor="middle"
                  fill="#0f172a"
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="monospace"
                  className="pointer-events-none"
                >
                  {node.label}
                </text>

                {health.count > 0 && (
                  <g transform="translate(45, -15)">
                    <circle r="9" fill={health.color} />
                    <text
                      x="0"
                      y="3"
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="9"
                      fontWeight="bold"
                      fontFamily="sans-serif"
                    >
                      {health.count}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>

        {selectedService && (
          <div className="absolute top-3 left-3 bg-sky-100 border border-sky-300 rounded-full px-3 py-1 text-xs font-mono text-sky-900 font-bold flex items-center gap-2 shadow-sm">
            <span>Filtered by: <strong>{selectedService}</strong></span>
            <button
              onClick={() => onSelectService('')}
              className="text-sky-700 hover:text-sky-950 font-bold"
            >
              ×
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
