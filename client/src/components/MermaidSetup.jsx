import React, { useEffect, useRef, useState } from "react";
import mermaid from "mermaid";

mermaid.initialize({
  startOnLoad: false,
  theme: "default",
  securityLevel: "loose",
});

const cleanMermaidChart = (diagram) => {
  if (!diagram) return "";

  let clean = diagram
    .replace(/```mermaid/gi, "")
    .replace(/```/g, "")
    .replace(/\r\n/g, "\n")
    .trim();

  if (!clean.startsWith("graph") && !clean.startsWith("flowchart")) {
    clean = `graph TD\n${clean}`;
  }

  return clean;
};

const autoFixNodes = (diagram) => {
  let index = 0;
  const bareNodes = new Map();

  return diagram.replace(/([A-Za-z0-9_]*)\[([^\]]+)\]/g, (match, existingId, label) => {
    const cleanLabel = label.trim().replace(/"/g, "'");
    if (existingId) {
      return `${existingId}["${cleanLabel}"]`;
    }

    if (bareNodes.has(cleanLabel)) {
      return bareNodes.get(cleanLabel);
    }

    index++;
    const id = `N${index}`;
    const node = `${id}["${cleanLabel}"]`;
    bareNodes.set(cleanLabel, node);
    return node;
  });
};

function MermaidSetup({ diagram }) {
  const containerRef = useRef(null);
  const [renderError, setRenderError] = useState(false);

  useEffect(() => {
    if (!diagram || !containerRef.current) return;

    let cancelled = false;

    const renderDiagram = async () => {
      try {
        containerRef.current.innerHTML = "";
        const uniqueId = `mermaid-${Math.random().toString(36).substring(2, 9)}`;
        const safeChart = autoFixNodes(cleanMermaidChart(diagram));
        const { svg } = await mermaid.render(uniqueId, safeChart);

        if (!cancelled && containerRef.current) {
          setRenderError(false);
          containerRef.current.innerHTML = svg;
        }
      } catch (error) {
        console.error("Mermaid render failed:", error);
        if (!cancelled) {
          setRenderError(true);
        }
      }
    };

    renderDiagram();

    return () => {
      cancelled = true;
    };
  }, [diagram]);

  return (
    <div className="bg-white dark:bg-slate-800 border border-gray-200 dark:border-white/15 rounded-lg p-4 overflow-x-auto">
      {renderError ? (
        <div className="text-xs text-gray-500 space-y-2">
          <p className="text-red-500 font-medium">Could not render diagram preview.</p>
          <pre className="bg-gray-50 p-3 rounded border text-gray-700 overflow-x-auto">
            {diagram}
          </pre>
        </div>
      ) : (
        <div ref={containerRef} />
      )}
    </div>
  );
}

export default MermaidSetup;
