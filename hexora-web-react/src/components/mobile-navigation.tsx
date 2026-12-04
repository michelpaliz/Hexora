import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatedCollapse } from './motion/animated-collapse';
import { ChevronDown } from 'lucide-react';
import { useLocale } from '@/i18n';
export function useMobileNavigation() {
  const [mobile, setMobile] = useState(() => matchMedia('(max-width: 700px)').matches);
  useEffect(() => { const mq = matchMedia('(max-width: 700px)'); const sync = () => setMobile(mq.matches); mq.addEventListener('change', sync); return () => mq.removeEventListener('change', sync); }, []);
  return mobile;
}
export function MobileNavigationDrawer({ open, onClose, children }: {open:boolean; onClose:()=>void; children:ReactNode}) {
  const ref = useRef<HTMLDialogElement>(null);
  const {t} = useLocale();
  useEffect(() => { if(open) ref.current?.showModal(); else ref.current?.close(); }, [open]);
  return <dialog ref={ref} className="mobile-navigation-drawer" aria-label={t('menu')} onKeyDown={e=>{if(e.key === "Escape") {e.preventDefault();e.stopPropagation();onClose();}}} onCancel={e=>{e.preventDefault();onClose();}} onClick={e=>{if(e.target===e.currentTarget) {const r=e.currentTarget.getBoundingClientRect(); if(e.clientX>r.right || e.clientY>r.bottom || e.clientX<r.left) onClose();}}}>{children}</dialog>;
}
/** Presentation only: callers retain all step guards, callbacks and draft state. */
export function ResponsiveStepper({current,total,label,children,progressLabel}: {current:number;total:number;label:string;children:ReactNode;progressLabel?:string}) {
  const [expanded,setExpanded]=useState(false);
  const mobile = useMobileNavigation();
  const {locale}=useLocale();
  useEffect(()=>setExpanded(false),[current]);
  return <div className={`responsive-stepper ${expanded?'steps-expanded':''}`}>
    <button type="button" className="mobile-step-summary" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>
      <span>{progressLabel || `${locale==='es'?'Paso':'Step'} ${current+1}/${total}`} · {label}</span><ChevronDown size={18}/>
      <span className="step-segments" aria-hidden="true">{Array.from({length:total},(_,i)=><i key={i} data-complete={i<current} data-current={i===current}/>)}</span>
    </button>
    {mobile ? <AnimatedCollapse open={expanded} keepMounted><div className="responsive-step-details">{children}</div></AnimatedCollapse> : children}
  </div>;
}
