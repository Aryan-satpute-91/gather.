import React from 'react';

export default function PageTitle({ title, description }) {
  return (
    <div className="section-title">
      <h1>{title}</h1>
      <p>{description}</p>
    </div>
  );
}
