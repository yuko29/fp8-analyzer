import React from 'react';

// Sticky frame for the format controls, shared by the Single Format and Compare pages.
// The strong blur keeps content scrolling beneath it from showing through.
const FormatPanel = ({ title, hint, className = '', children }) => (
  <section
    aria-label={title}
    className={`sticky top-0 z-20 bg-white/10 backdrop-blur-2xl rounded-xl p-3 border border-white/20 ${className}`}
  >
    <div className="flex flex-wrap items-baseline gap-x-3">
      <h2 className="font-bold">{title}</h2>
      {hint && <p className="text-xs text-blue-200">{hint}</p>}
    </div>
    {children}
  </section>
);

export default FormatPanel;
