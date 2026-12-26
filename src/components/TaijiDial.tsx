import { useState } from 'react';
import type { BaguaItem, TrigramKey } from '../types/wisdom';

interface DialProps {
  bagua: BaguaItem[];
  onChoose: (key: TrigramKey) => void;
  onOpen: () => void;
}

// 卦象从圆心向外读，初爻靠近太极。方位及爻线与罗盘共用数据。
export function TaijiDial({ bagua, onChoose, onOpen }: DialProps) {
  const [hovered, setHovered] = useState<BaguaItem | null>(null);
  return (
    <div className="dial" role="group" aria-label="后天八卦，选择卦象查看解读">
      <svg aria-hidden="true" viewBox="-180 -180 360 360" className="dial-rings">
        <defs>
          <radialGradient id="dial-paper">
            <stop stopColor="#fffcf0" />
            <stop offset=".58" stopColor="#fffcf0" stopOpacity=".85" />
            <stop offset="1" stopColor="#f9f2db" stopOpacity=".62" />
          </radialGradient>
          <linearGradient id="dial-metal" x2="1" y2="1">
            <stop stopColor="#957447" />
            <stop offset=".46" stopColor="#c19852" />
            <stop offset=".75" stopColor="#806334" />
            <stop offset="1" stopColor="#dcb276" />
          </linearGradient>
        </defs>
        <circle r="163" fill="url(#dial-paper)" className="dial-field" />
        <g fill="none" stroke="url(#dial-metal)">
          {[82, 87, 127, 151, 163, 166, 174].map(r =>
            <circle key={r} r={r} strokeWidth={r === 163 ? 1.6 : r === 174 ? .45 : .8} />)}
        </g>
        <g stroke="currentColor">
          {Array.from({length: 120}, (_, i) => (
            <path key={i} d={i % 5 ? 'M0 -161v4' : 'M0 -161v8'}
              transform={`rotate(${3 * i})`}
              strokeWidth={i % 5 ? .65 : 1.25} />
          ))}
        </g>
        {bagua.map(({key, houtian}) => (
          <g key={key} transform={`rotate(${houtian.angleDeg})`} fill="currentColor">
            <path d="M0 -178l3 4-3 4-3-4Z" />
            <path d="M0 -88V-151" transform="rotate(22.5)" stroke="currentColor" strokeWidth=".65" opacity=".76"/>
            <circle cy="-85" r="2" />
          </g>
        ))}
      </svg>

      {bagua.map(item => {
        const angle = item.houtian.angleDeg;
        const radians = angle * Math.PI / 180;
        return (
          <button key={item.key} className="dial-gua" aria-label={item.name + '卦，' + item.houtian.direction + '，' + item.nature}
            style={{ left: (50 + 33 * Math.sin(radians)) + '%', top: (50 - 33 * Math.cos(radians)) + '%', transform: `translate(-50%, -50%) rotate(${angle}deg)` }}
            onFocus={() => setHovered(item)} onBlur={() => setHovered(null)}
            onMouseEnter={() => setHovered(item)} onMouseLeave={() => setHovered(null)}
            onClick={() => { setHovered(null); onChoose(item.key); }}>
            <svg viewBox="-36 -34 72 68" aria-hidden="true" fill="currentColor">
              <text className="font-serif-cn" x="0" y="-20" textAnchor="middle" dominantBaseline="central"
                fontSize="16" fontWeight="700" transform={`rotate(${-angle} 0 -20)`}>{item.name}</text>
              {item.lines.map((solid, index) => (
                <path key={index} d={solid ? 'M-19 0h38' : 'M-19 0h16M3 0h16'}
                  transform={`translate(0 ${20 - 9 * index})`} stroke="currentColor" strokeWidth="5" />
              ))}
            </svg>
          </button>
        );
      })}
      <button className="dial-center" aria-label="打开八卦罗盘" onClick={onOpen}>
        <svg aria-hidden="true" viewBox="-80 -80 160 160">
          <defs>
            <linearGradient id="dial-ink" x2="1" y2="1">
              <stop stopColor="#204e48" /><stop offset="1" stopColor="#092b29" />
            </linearGradient>
          </defs>
          <circle r="78" fill="#fffcef" stroke="#a38451" />
          <path fill="url(#dial-ink)" d="M0 -78A78 78 0 0 0 0 78a39 39 0 0 0 0-78a39 39 0 0 1 0-78" />
          <circle cy="-39" r="11" fill="#153d39" />
          <circle cy="39" r="11" fill="#fffcef" />
        </svg>
      </button>
      {hovered && <span className="dial-note">{hovered.mnemonic}　{hovered.houtian.direction} · {hovered.wuxingLabel}</span>}
    </div>
  );
}
