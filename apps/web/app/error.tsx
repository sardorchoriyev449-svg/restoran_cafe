'use client';

export default function Failed() {
  return <div className="fail"><p>Menyuni yuklab bo‘lmadi. Birozdan keyin qayta urinib ko‘ring.</p><button className="btn on-field" data-b="vohas" onClick={() => location.reload()}>Qayta yuklash</button></div>;
}
