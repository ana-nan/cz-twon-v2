import { asset } from '../data/town';
import './birthday-scene.css';

const colors = ['#80a9df', '#ffe2a1', '#7395cd', '#fff4cf'];
const star = 'M0 -11 3 -4 11 -3 5 2 7 10 0 6 -7 10 -5 2 -11 -3 -3 -4Z';

function Garland({ mirrored }: { mirrored: boolean }) {
  return <g transform={mirrored ? 'translate(720 0) scale(-1 1)' : undefined}>
    <ellipse cx="53" cy="222" rx="28" ry="6" fill="#553328" opacity=".24"/>
    <path d="M52 219V92" stroke="#855035" strokeWidth="9" strokeLinecap="round"/>
    <path d="M50 217V92" stroke="#e7aa61" strokeWidth="4" strokeLinecap="round"/>
    <path d="M38 200H66L63 222Q52 226 41 222Z" fill="#945d46" stroke="#693f33"/>
    <path d="M40 204H64M41 218H63" stroke="#ecc180" strokeWidth="3"/>
    <path d="M52 98Q153 181 254 55" stroke="#775036" strokeWidth="3" fill="none"/>
    <path d="M52 97Q153 180 254 54" stroke="#f7d589" fill="none"/>
    {Array.from({length:10}, (_, i) => {
      // Attach each pendant to the same quadratic curve as the cord.
      const t = (i + 1) / 11;
      const x = 52 + 202*t, y = 98 + 166*t - 209*t*t;
      const angle = Math.atan2(166 - 418*t,202)*180/Math.PI;
      return <g key={i} transform={`translate(${x} ${y})`}>
        {i%2 === 0 ? <g transform={`rotate(${angle})`}>
          <path d="M-9 0H9L1 24Z" fill={colors[(i/2 + Number(mirrored))%4]} stroke="#fff3cb" strokeWidth="1.5"/>
          <path d="M-6 4H6" stroke="#fff6d7" strokeWidth="2"/>
        </g> : <>
          <path d="M0 0V12" stroke="#905b37" strokeWidth="2"/>
          <g transform="translate(0 16)" className="birthday-lamp">
            {i%4===3 ? <path d={star} strokeLinejoin="round"/> : <circle r="5"/>}
          </g>
        </>}
      </g>;
    })}
    <path d="M52 97L41 146 52 139 58 151 58 98" fill="#466aaa" stroke="#abcdf7"/>
    <path d="M52 99Q22 75 32 105Q39 112 52 99Q85 74 72 105Q67 113 52 99" fill="#799dd5" stroke="#385488" strokeWidth="2"/>
    <circle cx="52" cy="99" r="5" fill="#ffc15b"/>
    <path className="birthday-lamp" d={star} transform="translate(52 78) scale(1.45)" strokeLinejoin="round"/>
  </g>;
}

export function BirthdayScene({ celebrating }: { celebrating:boolean }) {
  return <>
    <div className="birthday-installation" role="img" aria-label="9·12 生日快乐，星灯和彩旗下的草莓蛋糕与礼物">
      <svg aria-hidden="true" viewBox="0 0 720 240">
        <Garland mirrored={false}/><Garland mirrored/>
        <ellipse cx="360" cy="217" rx="146" ry="15" fill="#422820" opacity=".34" style={{filter:"blur(4px)"}}/>
      </svg>
      <img src={asset('seasonal/birthday-starlight.png')} alt="" draggable={false}/>
      <span className="birthday-candlelight"/>
    </div>
    {celebrating && <div className="birthday-confetti" aria-hidden="true">
      {Array.from({ length: 32 }, (_, i) => <i key={i} style={{ left: (i*37%96)+'%', animationDelay: (i*17%19)/10+'s', background: colors[i%colors.length] }}/>)}
    </div>}
  </>;
}
