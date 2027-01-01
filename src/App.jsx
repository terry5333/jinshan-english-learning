import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { BookOpen, CalendarDays, ChevronDown, ChevronRight, CircleHelp, ClipboardList, FileText, Gamepad2, GraduationCap, Headphones, Home, LogOut, Menu, Mic2, Plus, Search, Settings, ShieldCheck, Sparkles, Trophy, Users, Volume2, X, Check, Clock3, ArrowUpRight, MoreHorizontal, Play, Upload, UserRound, BarChart3 } from 'lucide-react';
import { auth, claimStaffInvite, getUserProfile, signInWithGoogle, signOutUser } from './firebase.js';
import { AdminWorkspace, OralTabletPage, R2FileLink, SpeakingPractice, TeacherWorkspace, TestWorkspace, VocabPractice, WordGamePage } from './management.jsx';
import { createRecord, updateRecord, useCollection } from './firestore.js';

const menu = [
  { id: 'home', label: '學習總覽', icon: Home, group: '學習' },
  { id: 'exams', label: '考試查詢', icon: CalendarDays, group: '學習' },
  { id: 'speaking', label: '口說練習', icon: Mic2, group: '學習' },
  { id: 'vocab', label: '單字和金句', icon: BookOpen, group: '學習' },
  { id: 'grammar', label: '文法重點', icon: FileText, group: '學習' },
  { id: 'games', label: '小遊戲專區', icon: Gamepad2, group: '學習' },
  { id: 'ranking', label: '排行榜', icon: Trophy, group: '學習' },
  { id: 'teacher', label: '教師工作台', icon: GraduationCap, group: '管理' },
  { id: 'admin', label: '系統管理', icon: ShieldCheck, group: '管理' },
];

function StaffNavigation({portal,staffProfile,onSignOut,open,setOpen}) {
  const routes=portal==='admin'?[{href:'/admin',label:'管理員平台',icon:ShieldCheck,active:portal==='admin'}]:[
    {href:'/teacher',label:'英文老師工作台',icon:GraduationCap,active:portal==='teacher'},
    {href:'/test',label:'口試考試',icon:Mic2,active:portal==='test'},
  ];
  const brand=<a href="/" className="portal-brand"><img src="/terry-edu-logo.png" alt="Terry Edu"/><span><b>金山高中</b><small>英語學習網</small></span></a>;
  return <>
    <aside className={`portal-sidebar ${open?'is-open':''}`}>
      {brand}<div className="portal-nav-label">工作空間</div>
      <nav>{routes.map(({href,label,icon:Icon,active})=><a key={href} className={active?'current':''} href={href} onClick={()=>setOpen(false)}><Icon size={19}/>{label}</a>)}</nav>
      <a className="portal-sidebar-home" href="/">返回學生學習網</a>
      {staffProfile&&<div className="portal-sidebar-user"><span>{staffProfile.name}</span><small>{staffProfile.email}</small><button onClick={onSignOut}><LogOut size={15}/>登出</button></div>}
    </aside>
    {open&&<button className="portal-sidebar-backdrop" aria-label="關閉導覽列" onClick={()=>setOpen(false)}/>}
    <header className="portal-mobile-bar"><button className="portal-mobile-toggle" aria-label={open?'關閉導覽列':'開啟導覽列'} onClick={()=>setOpen(!open)}>{open?<X size={21}/>:<Menu size={21}/>}</button>{brand}<span className="portal-mobile-title">{portal==='admin'?'管理員平台':portal==='test'?'口試考試':'英文老師工作台'}</span></header>
  </>;
}

function readStudentIdentity() {
  try { const value = typeof localStorage === 'undefined' ? null : JSON.parse(localStorage.getItem('jinshan-student-identity') || 'null'); return value?.classId && value?.seat ? value : null; }
  catch { return null; }
}

function App() {
  const [active, setActive] = useState('home');
  const [sidebarOpen,setSidebarOpen]=useState(false);
  const path = window.location.pathname;
  const portal = path === '/teacher' || path.startsWith('/teacher/') ? 'teacher' : path === '/admin' || path.startsWith('/admin/') ? 'admin' : path === '/test' || path.startsWith('/test/') ? 'test' : 'student';
  const [role, setRole] = useState(portal === 'test' ? 'teacher' : portal);
  const [studentIdentity, setStudentIdentity] = useState(readStudentIdentity);
  const [modal, setModal] = useState(portal === 'student' && !studentIdentity ? 'student' : '');
  const [className, setClassName] = useState(studentIdentity?.classId || '');
  const [seat, setSeat] = useState(studentIdentity?.seat || '');
  const [studentReady, setStudentReady] = useState(Boolean(studentIdentity?.classId && studentIdentity?.seat));
  const [toast, setToast] = useState('');
  const [examName, setExamName] = useState('');
  const [examEditing, setExamEditing] = useState(null);
  const [examDate, setExamDate] = useState(new Date().toISOString().slice(0,10));
  const [examType, setExamType] = useState('單字');
  const [examTime, setExamTime] = useState('');
  const [examScope, setExamScope] = useState('');
  const [examClasses, setExamClasses] = useState([]);
  const [examScheduleId, setExamScheduleId] = useState('');
  const [examScheduleTitle, setExamScheduleTitle] = useState('');
  const [staffProfile, setStaffProfile] = useState(null);
  const oralRoute = window.location.pathname.match(/^\/oral\/([^/]+)/);
  const studentExams = useCollection('exams', [['classIds', 'array-contains', className]], Boolean(className));
  const contentState = useCollection('content');
  const classesState = useCollection('classes');
  const studentSeatState = useCollection('studentSeats', className ? [['classId', '==', className]] : [], Boolean(className));
  const selectedStudentSeat = studentSeatState.data.find((item) => String(item.seat).padStart(2, '0') === String(seat).padStart(2, '0'));
  const studentDisplayName = selectedStudentSeat?.maskedName || '';
  const examSchedulesState = useCollection('examSchedules');
  const activeExamSchedule = examSchedulesState.data.filter((item) => item.active).sort((a,b)=>(b.createdAt?.toMillis?.()||new Date(b.createdAt||0).getTime())-(a.createdAt?.toMillis?.()||new Date(a.createdAt||0).getTime()))[0];
  const staffClasses = [...new Set([...(staffProfile?.classIds || []), ...classesState.data.filter((item) => staffProfile?.uid && item.createdBy === staffProfile.uid).map((item) => item.classId || item.id)])];
  const staffExams = useCollection('exams', role === 'teacher' && staffClasses.length ? [['classIds', 'array-contains-any', staffClasses.slice(0, 30)]] : [], role === 'teacher' && staffClasses.length > 0);
  const adminExams = useCollection('exams', [], role === 'admin');
  const mediaState = useCollection('media');
  const userState = useCollection('users', [], role === 'admin');
  const studentState = useCollection('students', role === 'admin' ? [] : staffClasses.length ? [['classId', 'in', staffClasses.slice(0, 30)]] : [], role === 'admin' || (role === 'teacher' && staffClasses.length > 0));
  const rankingState = useCollection('rankings', [['classId', '==', className]], Boolean(className));
  const scheduledPeriodEvents = role === 'student' && className && activeExamSchedule ? (() => {
    const period = activeExamSchedule;
    const common = { classIds: [className], scheduleId: period.id, scheduleTitle: period.title };
    return [
      period.examDate ? { id: `${period.id}_written`, ...common, title: period.title || '段考', kind: '段考', date: period.examDate, time: period.examTime || '時間待公告', scope: period.scope || '老師尚未填寫範圍' } : null,
      period.oralDate ? { id: `${period.id}_oral`, ...common, title: `${period.title || '段考'}口試`, kind: '口試', date: period.oralDate, time: period.oralTime || '時間待公告', scope: '單字、句子與問答' } : null,
    ].filter(Boolean);
  })() : [];
  const visibleStudentQuizzes = studentExams.data.filter((exam) => activeExamSchedule ? exam.scheduleId === activeExamSchedule.id : !exam.scheduleId);
  const visibleExams = role === 'admin' ? adminExams.data : role === 'teacher' ? staffExams.data : [...visibleStudentQuizzes, ...scheduledPeriodEvents];
  const studentContent = activeExamSchedule ? contentState.data.filter((item) => item.scheduleId === activeExamSchedule.id) : contentState.data.filter((item) => !item.scheduleId);

  useEffect(() => {
    if (!studentReady || studentSeatState.loading) return;
    const normalizedSeat = String(seat).padStart(2, '0');
    if (!studentSeatState.data.some((item) => String(item.seat).padStart(2, '0') === normalizedSeat)) {
      setStudentReady(false); setStudentIdentity(null); setSeat(''); setModal('student'); localStorage.removeItem('jinshan-student-identity');
    }
  }, [studentReady, studentSeatState.loading, studentSeatState.data, className, seat]);

  useEffect(() => {
    if (portal === 'student' || !auth) return undefined;
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!active) return;
      if (!user) { setStaffProfile(null); return; }
      try {
        let profile = await getUserProfile(user.uid);
        if (!profile) profile = await claimStaffInvite(user);
        const expectedRole = portal === 'test' ? 'teacher' : portal;
        if (active && profile?.role === expectedRole) {
          setStaffProfile({ uid: user.uid, name: profile.displayName || user.displayName || user.email, email: user.email, classIds: profile.classIds || [] });
          setRole(expectedRole);
        } else if (active) setStaffProfile(null);
      } catch { if (active) setStaffProfile(null); }
    });
    return () => { active = false; unsubscribe(); };
  }, [portal]);

  const notify = (message) => { setToast(message); window.setTimeout(() => setToast(''), 2600); };
  const openExam = (exam=null, context=null) => { setExamEditing(exam); setExamName(exam?.title||''); setExamDate(exam?.date?.toDate?exam.date.toDate().toISOString().slice(0,10):exam?.date||new Date().toISOString().slice(0,10)); setExamType(exam?.kind||'單字'); setExamTime(exam?.time||''); setExamScope(exam?.scope||''); setExamClasses(exam?.classIds||(context?.classId?[context.classId]:[])); setExamScheduleId(exam?.scheduleId||context?.scheduleId||''); setExamScheduleTitle(exam?.scheduleTitle||context?.scheduleTitle||''); setModal('exam'); };
  const go = (id) => { setActive(id); setSidebarOpen(false); };
  const handleRole = async (next) => {
    if (next === 'student') {
      await signOutUser(); setStaffProfile(null); setRole('student'); setActive('home'); return;
    }
    try {
      const credential = await signInWithGoogle();
      let profile = await getUserProfile(credential.user.uid);
      if (!profile) profile = await claimStaffInvite(credential.user);
      if (!profile || profile.role !== next) {
        await signOutUser(); setRole('student'); setActive('home');
        notify(profile ? '此 Google 帳號沒有該入口的權限' : '帳號尚未建立教師/管理員資料，請聯絡管理員'); return;
      }
      setStaffProfile({ uid: credential.user.uid, name: profile.displayName || credential.user.displayName || credential.user.email, email: credential.user.email, classIds: profile.classIds || [] });
      setRole(next); setActive(next === 'teacher' ? 'teacher' : 'admin'); notify(`Google 登入成功：${credential.user.email}`);
    } catch (error) { setRole('student'); setActive('home'); notify(error?.message || 'Google 登入未完成'); }
  };

  if (oralRoute) return <OralTabletPage sessionId={decodeURIComponent(oralRoute[1])}/>;

  if (portal !== 'student') return <div className={`portal-shell portal-${portal}`}><StaffNavigation portal={portal} staffProfile={staffProfile} onSignOut={async()=>{await signOutUser();setStaffProfile(null);notify('已登出')}} open={sidebarOpen} setOpen={setSidebarOpen}/><main className="portal-main">{!staffProfile ? <div className="portal-login"><div className="portal-mark"><img src="/terry-edu-logo.png" alt=""/></div><div className="eyebrow">{portal==='admin'?'ADMIN PORTAL':portal==='test'?'ORAL EXAM':'ENGLISH TEACHER'}</div><h1>{portal==='admin'?'管理員登入':portal==='test'?'口試考試系統':'英文老師工作台'}</h1><p>請使用已授權的 Google 帳號登入。</p><button className="primary-btn" onClick={()=>handleRole(portal==='test'?'teacher':portal)}>{portal==='admin'?'Google 登入管理員':portal==='test'?'Google 登入並進入口試':'Google 登入英文老師'}</button><a href="/">返回學生學習網</a></div> : portal==='teacher' ? <TeacherWorkspace onNewExam={(context)=>openExam(null,context)} onEditExam={openExam} notify={notify} exams={staffExams.data} content={contentState.data} staffProfile={staffProfile} classes={classesState.data}/> : portal==='admin' ? <AdminWorkspace notify={notify} users={userState.data} students={studentState.data} content={contentState.data} media={mediaState.data} classes={classesState.data}/> : <TestWorkspace exams={staffExams.data} classes={classesState.data.filter(c=>staffClasses.includes(c.classId||c.id))} content={contentState.data}/>}</main>{modal&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setModal('')}}><div className="modal"><button className="modal-close" onClick={()=>setModal('')}><X size={18}/></button>{modal==='exam'&&<><div className="modal-kicker">CREATE QUIZ</div><h2>{examEditing?'編輯':'新增'}班級小考</h2><p className="modal-desc">小考會儲存到 Firestore，並依班級顯示。</p>{examScheduleId&&<div className="exam-bank-context-bar">新增至題庫：<b>{examScheduleTitle}</b></div>}<label className="field-label">小考名稱</label><input className="input" value={examName} onChange={e=>setExamName(e.target.value)}/><div className="field-row"><div><label className="field-label">考試日期</label><input className="input" type="date" value={examDate} onChange={e=>setExamDate(e.target.value)}/></div><div><label className="field-label">小考類型</label><select className="input" value={examType} onChange={e=>setExamType(e.target.value)}><option>單字</option><option>單字＋金句</option><option>習作英聽</option><option>自訂小考</option></select></div></div><label className="field-label">小考時間</label><input className="input" value={examTime} onChange={e=>setExamTime(e.target.value)} placeholder="例如：第 1、2 節"/><label className="field-label">小考範圍</label><textarea className="input" rows="2" value={examScope} onChange={e=>setExamScope(e.target.value)}/><label className="field-label">適用班級</label><div className="class-pills">{classesState.data.filter(c=>portal==='admin'||staffClasses.includes(c.classId||c.id)).map(c=>{const id=c.classId||c.id;return <label key={c.id} className="check-pill"><input type="checkbox" checked={examClasses.includes(id)} disabled={Boolean(examScheduleId)} onChange={e=>setExamClasses(prev=>e.target.checked?[...prev,id]:prev.filter(x=>x!==id))}/>{c.title||`${id} 班`}</label>})}</div><button className="primary-btn full" disabled={!examName.trim()||!examClasses.length} onClick={async()=>{try{const values={title:examName.trim(),kind:examType,date:examDate,classIds:examClasses,time:examTime.trim()||'時間待公告',scope:examScope.trim()||'範圍待公告',scheduleId:examScheduleId||'',scheduleTitle:examScheduleTitle||'',updatedAt:new Date()};if(examEditing)await updateRecord('exams',examEditing.id,values);else await createRecord('exams',{...values,createdAt:new Date()});setModal('');setExamEditing(null);setExamName('');setExamClasses([]);setExamScope('');setExamTime('');notify(examEditing?'小考已更新':'小考已儲存到 Firestore')}catch(error){notify(error.message||'儲存小考失敗')}}}>發布小考 <ArrowUpRight size={16}/></button></>}</div></div>}{toast&&<div className="toast"><Check size={16}/>{toast}</div>}</div>;

  return <div className="app-shell student-shell">
    <main className="main-area">
      <aside className={`student-sidebar ${sidebarOpen?'is-open':''}`}>
        <a className="student-brand" href="/"><img src="/terry-edu-logo.png" alt="Terry Edu"/><span><b>金山高中</b><small>英語學習網</small></span></a>
        <div className="student-sidebar-label">學習空間</div>
        <nav>{menu.filter(item=>item.group==='學習').map(item=>{const Icon=item.icon;return <button key={item.id} className={active===item.id?'selected':''} onClick={()=>go(item.id)}><Icon size={19}/><span>{item.label}</span></button>})}</nav>
        <div className="student-sidebar-footer"><span>{studentReady?`${studentDisplayName?`${studentDisplayName} · `:''}${className} 班 · ${seat} 號`:'尚未選擇班級座號'}</span><button className="outline-btn small" onClick={()=>setModal('student')}>{studentReady?'切換學生':'選班級座號'}</button></div>
      </aside>
      {sidebarOpen&&<button className="student-sidebar-backdrop" aria-label="關閉導覽列" onClick={()=>setSidebarOpen(false)}/>}
      <header className="student-mobile-bar"><button className="student-mobile-toggle" aria-label={sidebarOpen?'關閉導覽列':'開啟導覽列'} onClick={()=>setSidebarOpen(!sidebarOpen)}>{sidebarOpen?<X size={21}/>:<Menu size={21}/>}</button><a className="student-brand" href="/"><img src="/terry-edu-logo.png" alt="Terry Edu"/><span><b>金山高中</b><small>英語學習網</small></span></a><button className="outline-btn small" onClick={()=>setModal('student')}>{studentReady?`${className} 班 ${seat} 號`:'班級／座號'}</button></header>
      <div className="page-wrap">
        {active==='home' && <StudentLanding setActive={setActive} className={className} seat={seat} studentName={studentDisplayName} studentReady={studentReady} setModal={setModal} exams={visibleExams} content={studentContent}/>}
        {active==='exams' && <ExamPage exams={visibleExams} loading={role==='teacher'?staffExams.loading:role==='admin'?adminExams.loading:studentExams.loading}/>}
        {active==='speaking' && <SpeakingPage content={studentContent}/>}
        {active==='vocab' && <VocabPage notify={notify} content={studentContent} loading={contentState.loading}/>}
        {active==='grammar' && <GrammarPage content={studentContent} loading={contentState.loading}/>}
        {active==='games' && <WordGamePage content={studentContent}/>}
        {active==='ranking' && <RankingLivePage rankings={rankingState.data} loading={rankingState.loading}/>}
        {active==='teacher' && <TeacherWorkspace onNewExam={(context)=>openExam(null,context)} onEditExam={openExam} notify={notify} exams={visibleExams} content={contentState.data} staffProfile={staffProfile} classes={classesState.data}/>}
        {active==='admin' && <AdminWorkspace notify={notify} users={userState.data} students={studentState.data} content={contentState.data} media={mediaState.data} classes={classesState.data}/>}
      </div>
    </main>
    {modal && <div className={`modal-backdrop ${modal==='student'?'student-entry-backdrop':''}`} onMouseDown={e=>{if(modal!=='student'&&e.target===e.currentTarget)setModal('')}}><div className={`modal ${modal==='oral'?'oral-modal':''} ${modal==='student'?'student-entry-modal':''}`}>{modal!=='student'&&<button className="modal-close" onClick={()=>setModal('')}><X size={18}/></button>}
      {modal==='student' && <><div className="student-entry-mark"><img src="/terry-edu-logo.png" alt=""/></div><div className="modal-kicker">金山高中 · 英語學習網</div><h2>先選擇班級與座號</h2><p className="modal-desc">選擇班級和座號，查看對應的學習內容。</p><label className="field-label">班級</label><select className="input" value={className} onChange={e=>{setClassName(e.target.value);setSeat('')}}><option value="">選擇班級</option>{classesState.data.map(c=>{const id=c.classId||c.id;return <option key={c.id} value={id}>{c.title||`${id} 班`}</option>})}</select><label className="field-label">座號</label><select className="input" value={seat} onChange={e=>setSeat(e.target.value)}><option value="">選擇座號</option>{studentSeatState.data.map(item=>String(item.seat).padStart(2,'0')).sort().map(value=><option key={value} value={value}>{value} 號</option>)}</select>{studentDisplayName&&<p className="form-hint">姓名：<b>{studentDisplayName}</b></p>}<button className="primary-btn full" disabled={!className||!seat||studentSeatState.loading||!studentSeatState.data.some((item)=>String(item.seat).padStart(2,'0')===seat)} onClick={()=>{const identity={classId:className,seat:String(seat).padStart(2,'0')};localStorage.setItem('jinshan-student-identity',JSON.stringify(identity));setStudentIdentity(identity);setSeat(identity.seat);setStudentReady(true);setModal('');notify(`已進入 ${className} 班 ${identity.seat} 號`)}}>進入學習網 <ArrowUpRight size={16}/></button>{className&&studentSeatState.loading&&<div className="empty-state">正在同步學生名單…</div>}{className&&!studentSeatState.loading&&!studentSeatState.data.length&&<div className="empty-state">這個班目前沒有座號，請老師先建立學生名單。</div>}{!classesState.data.length&&<div className="empty-state">班級資料載入中…</div>}</>}
      {modal==='exam' && <><div className="modal-kicker">CREATE EXAM</div><h2>{examEditing?'編輯':'新增'}班級考試</h2><p className="modal-desc">考試會儲存到 Firestore，並依班級顯示。</p><label className="field-label">考試名稱</label><input className="input" placeholder="輸入考試名稱" value={examName} onChange={e=>setExamName(e.target.value)}/><div className="field-row"><div><label className="field-label">考試日期</label><input className="input" type="date" value={examDate} onChange={e=>setExamDate(e.target.value)}/></div><div><label className="field-label">考試類型</label><select className="input" value={examType} onChange={e=>setExamType(e.target.value)}><option>單字</option><option>單字＋金句</option><option>習作英聽</option><option>自訂考試</option></select></div></div><label className="field-label">考試時間</label><input className="input" value={examTime} onChange={e=>setExamTime(e.target.value)} placeholder="例如：第 1、2 節"/><label className="field-label">考試範圍</label><textarea className="input" rows="2" value={examScope} onChange={e=>setExamScope(e.target.value)} placeholder="輸入單元、頁數或題型"/><label className="field-label">適用班級</label><div className="class-pills">{classesState.data.filter(c=>role==='admin'||(staffProfile?.classIds||[]).includes(c.classId||c.id)).map(c=>{const id=c.classId||c.id;return <label key={c.id} className="check-pill"><input type="checkbox" checked={examClasses.includes(id)} disabled={Boolean(examScheduleId)} onChange={e=>setExamClasses(prev=>e.target.checked?[...prev,id]:prev.filter(x=>x!==id))}/>{c.title||`${id} 班`}</label>})}</div><button className="primary-btn full" disabled={!examName.trim()||!examClasses.length} onClick={async()=>{try{const values={title:examName.trim(),kind:examType,date:examDate,classIds:examClasses,time:examTime.trim()||'時間待公告',scope:examScope.trim()||'範圍待公告',scheduleId:examScheduleId||'',scheduleTitle:examScheduleTitle||'',updatedAt:new Date()};if(examEditing)await updateRecord('exams',examEditing.id,values);else await createRecord('exams',{...values,createdAt:new Date()});setModal('');setExamEditing(null);setExamName('');setExamClasses([]);setExamScope('');setExamTime('');notify(examEditing?'考試已更新':'考試已儲存到 Firestore')}catch(error){notify(error.message||'儲存考試失敗')}}}>發布考試 <ArrowUpRight size={16}/></button>{!classesState.data.length&&<div className="empty-state">請先在 Firestore classes 集合建立班級。</div>}</>}
      {modal==='oral' && <><div className="modal-kicker">ORAL EXAM CONTROL</div><h2>口試考試系統</h2><p className="modal-desc">教師請進入教師工作台的「口試考試」頁籤建立場次並顯示 QR Code。</p><div className="modal-actions"><button className="secondary-btn" onClick={()=>setModal('')}>關閉</button><button className="primary-btn" onClick={()=>{setModal('');setActive('teacher')}}>前往教師工作台 <ArrowUpRight size={15}/></button></div></>}
      {modal==='profile' && <><div className="profile-large">學</div><h2>學生</h2><p className="modal-desc">{className||'未選班級'} 班 · {seat||'未選座號'} 號</p><button className="secondary-btn full" onClick={()=>{setModal('student');setStudentReady(false)}}>切換班級或座號</button></>}
    </div></div>}
    {toast&&<div className="toast"><Check size={16}/>{toast}</div>}
  </div>;
}
export default App;

function StudentLanding({setActive,className,seat,studentName,studentReady,setModal,exams,content}) {
  const today=new Date();today.setHours(0,0,0,0);
  const upcomingExams=studentReady?exams.map((exam)=>{const raw=exam.date?.toDate?exam.date.toDate():typeof exam.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(exam.date)?new Date(`${exam.date}T00:00:00`):new Date(exam.date);if(Number.isNaN(raw.getTime()))return null;const date=new Date(raw.getFullYear(),raw.getMonth(),raw.getDate());return{exam,date,days:Math.round((date.getTime()-today.getTime())/86400000)}}).filter((item)=>item&&item.days>=0).sort((a,b)=>a.date-b.date):[];
  const nextExam=upcomingExams[0];
  const items=[
    {id:'exams',icon:CalendarDays,title:'考試查詢',desc:'查看班級考試日期與範圍'},
    {id:'speaking',icon:Mic2,title:'口說練習',desc:'練習單字、句子與問答'},
    {id:'vocab',icon:BookOpen,title:'單字和金句',desc:'選擇單元開始複習'},
    {id:'grammar',icon:FileText,title:'文法重點',desc:'閱讀老師整理的講義'},
    {id:'games',icon:Gamepad2,title:'單字小遊戲',desc:'用遊戲複習學過的單字'},
    {id:'ranking',icon:Trophy,title:'學習排行榜',desc:'看看班級學習成果'},
  ];
  return <div className="student-home">
    <section className="student-hero">
      <div className="student-hero-copy"><span className="student-hero-kicker">JINSHAN · ENGLISH LEARNING</span><h1>今天，想練習<br/>哪一種英文？</h1><p>{studentReady?`嗨，${studentName||`${className} 班 ${seat} 號同學`}，開始你的練習吧。`:'你的班級學習內容都在這裡。'}</p><button className="student-switch" onClick={()=>setModal('student')}>{studentReady?`${studentName?`${studentName} · `:''}${className} 班 ${seat} 號`:'選擇班級與座號'} <ChevronDown size={16}/></button></div>
      <div className="student-hero-mark"><span className="hero-orbit orbit-one"/><span className="hero-orbit orbit-two"/><img src="/terry-edu-logo.png" alt="Terry Edu"/><i>Learn<br/>a little<br/>every day</i></div>
    </section>
    <section className={`student-updates exam-reminder ${nextExam&&nextExam.days<=3?'is-soon':''}`}>
      <div className="updates-icon"><CalendarDays size={20}/></div>
      <div className="updates-copy">
        <span>{nextExam?'UPCOMING EXAM':'EXAM REMINDER'}</span>
        <h2>{nextExam?(nextExam.exam.title||nextExam.exam.kind||'近期考試'):'近期考試提醒'}</h2>
        <p>{!studentReady?'選好班級後，就能看到老師安排的考試提醒。':nextExam?`${nextExam.date.toLocaleDateString('zh-TW',{month:'long',day:'numeric',weekday:'long'})} · ${nextExam.exam.time||'時間待公告'} · 範圍：${nextExam.exam.scope||'老師尚未填寫'}`:'目前沒有近期考試安排。'}</p>
      </div>
      {nextExam&&<span className="exam-countdown">{nextExam.days===0?'今天考試':nextExam.days===1?'明天考試':`還有 ${nextExam.days} 天`}</span>}
      <button className="updates-action" onClick={()=>studentReady?setActive('exams'):setModal('student')}>{studentReady?'查看考試':'選擇班級'} <ArrowUpRight size={16}/></button>
    </section>
    <div className="student-section-head"><div><span>LEARNING SPACE</span><h2>學習專區</h2></div><p>選一項，現在開始</p></div>
    <div className="student-cards">{items.map(({id,icon:Icon,title,desc},index)=><button className={`student-card student-card-${index+1}`} key={id} onClick={()=>setActive(id)}><span className="student-card-icon"><Icon size={21}/></span><span><b>{title}</b><small>{desc}</small></span><span className="student-card-arrow"><ArrowUpRight size={17}/></span></button>)}</div>
    <div className="student-footnote">Terry Edu · 金山高中英語學習網 · 學習內容 {content.length} 項</div>
  </div>;
}

function NavItem({item,active,onClick}){const Icon=item.icon;return <button className={`nav-item ${active?'active':''}`} onClick={onClick}><Icon size={17}/><span>{item.label}</span>{item.badge&&<i>{item.badge}</i>}</button>}
function PageHeading({eyebrow,title,desc,action}){return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{desc}</p></div>{action}</div>}
function HomePage({setActive,className,seat,studentReady,setModal,exams,content,loading}){const words=content.filter(item=>item.type==='word');return <>
  <PageHeading eyebrow={new Date().toLocaleDateString('zh-TW',{weekday:'long',year:'numeric',month:'2-digit',day:'2-digit'})} title={<>早安，金山同學 <span className="wave">✦</span></>} desc="準備好開始今天的英語練習了嗎？" action={<button className="outline-btn" onClick={()=>setModal('student')}><UserRound size={16}/>{studentReady?`${className} 班 · ${seat} 號`:'選擇班級與座號'}<ChevronDown size={15}/></button>}/>
  <div className="welcome-card"><div className="welcome-copy"><div className="welcome-tag"><Sparkles size={13}/> 英語學習空間</div><h2>每天一點點，<br/><em>英文更進步。</em></h2><p>從老師安排的學習內容開始今天的練習。</p><button className="welcome-cta" onClick={()=>setActive('vocab')}>開始單字練習 <ArrowUpRight size={15}/></button></div><div className="welcome-art"><div className="art-ring ring-one"/><div className="art-ring ring-two"/><div className="art-book"><BookOpen size={52}/></div><div className="art-spark spark-a">✳</div><div className="art-spark spark-b">✦</div><div className="art-bubble">Keep<br/>going!</div><div className="art-leaf">✧</div></div></div>
  <div className="stats-grid"><Stat icon={BookOpen} tint="mint" label="單字題庫" value={words.length} suffix="個" sub="老師目前建立的單字"/><Stat icon={Mic2} tint="peach" label="口說題庫" value={content.filter(item=>['sentence','question'].includes(item.type)).length} suffix="題" sub="句子與問答題目"/><Stat icon={CalendarDays} tint="lilac" label="近期考試" value={exams.length} suffix="場" sub="此班級已發布"/><Stat icon={TargetIcon} tint="yellow" label="學習紀錄" value="—" suffix="" sub="完成練習後顯示"/> </div>
  <div className="content-grid"><section className="panel exam-panel"><PanelHeading title="近期考試" sub="為下一次挑戰做好準備" action={<button className="text-btn" onClick={()=>setActive('exams')}>查看全部 <ArrowUpRight size={14}/></button>}/>{loading?<div className="empty-state">載入考試資料中…</div>:exams.length?<div className="exam-list">{exams.slice(0,3).map(e=><ExamRow key={e.id} exam={e}/>)}</div>:<div className="empty-state">目前沒有此班級的考試安排。</div>}</section><section className="panel quick-panel"><PanelHeading title="快速開始" sub="挑一個項目，現在就開始"/><div className="quick-grid"><Quick icon={BookOpen} tint="mint" title="單字練習" meta={`${words.length} 個單字`} click={()=>setActive('vocab')}/><Quick icon={Mic2} tint="peach" title="口說練習" meta="跟讀句子與問答" click={()=>setActive('speaking')}/><Quick icon={FileText} tint="blue" title="文法重點" meta="老師上傳的講義" click={()=>setActive('grammar')}/><Quick icon={Gamepad2} tint="yellow" title="單字小遊戲" meta="使用單字題庫出題" click={()=>setActive('games')}/></div></section></div>
</>}
function TargetIcon({size=18}){return <span className="target-icon">◎</span>}
function Stat({icon:Icon,tint,label,value,suffix,sub}){return <div className="stat-card"><div className={`stat-icon ${tint}`}><Icon size={17}/></div><div className="stat-label">{label}</div><div className="stat-value">{value}<span>{suffix}</span></div><div className="stat-sub">{sub}</div></div>}
function PanelHeading({title,sub,action}){return <div className="panel-heading"><div><h3>{title}</h3><p>{sub}</p></div>{action}</div>}
function ExamRow({exam}){const date=exam.date?.toDate?exam.date.toDate():new Date(`${exam.date||''}T00:00:00`);const valid=!Number.isNaN(date.getTime());return <div className="exam-row"><div className="date-box"><b>{valid?`${String(date.getMonth()+1).padStart(2,'0')}/${String(date.getDate()).padStart(2,'0')}`:'—'}</b><span>{valid?date.toLocaleDateString('zh-TW',{weekday:'short'}):'日期'}</span></div><div className="exam-info"><div className="exam-type-line"><span className="tiny-dot"/>{exam.kind||'考試'}</div><b>{exam.title||'未命名考試'}</b><span className="exam-time"><Clock3 size={13}/>{exam.time||'時間待公告'}</span></div><button className="row-more"><MoreHorizontal size={18}/></button></div>}
function Quick({icon:Icon,tint,title,meta,click}){return <button className="quick-card" onClick={click}><div className={`quick-icon ${tint}`}><Icon size={18}/></div><div><b>{title}</b><span>{meta}</span></div><ArrowUpRight className="quick-arrow" size={15}/></button>}

function ExamPage({exams,loading}){return <><PageHeading eyebrow="YOUR SCHEDULE" title="考試查詢" desc="掌握各科考試時間與範圍，按自己的步調準備。"/><div className="filter-row"><button className="filter-active">全部考試 <span>{exams.length}</span></button><div className="filter-spacer"/><button className="outline-btn small"><CalendarDays size={15}/>本學期<ChevronDown size={14}/></button></div>{loading?<div className="empty-state">載入考試資料中…</div>:exams.length?<div className="exam-calendar">{exams.map(e=>{const date=e.date?.toDate?e.date.toDate():new Date(`${e.date||''}T00:00:00`);return <div className="calendar-card" key={e.id}><div className="calendar-date"><span>{Number.isNaN(date.getTime())?'—':date.toLocaleDateString('en-US',{month:'short'}).toUpperCase()}</span><b>{Number.isNaN(date.getTime())?'—':String(date.getDate()).padStart(2,'0')}</b><small>{Number.isNaN(date.getTime())?'':date.toLocaleDateString('en-US',{weekday:'short'}).toUpperCase()}</small></div><div className="calendar-content"><div className="exam-type-line"><span className="tiny-dot"/>{e.kind||'考試'}</div><h3>{e.title||'未命名考試'}</h3><div className="preview-meta"><span><Clock3 size={14}/>{e.time||'時間待公告'}</span><span><Users size={14}/>{(e.classIds||[]).join('、')} 班</span></div><div className="scope-box"><span>考試範圍</span><b>{e.scope||'老師尚未填寫範圍'}</b></div></div><div className="exam-status"><span className="status-pill green-pill">{Number.isNaN(date.getTime())?'待公告':date>=new Date()?'即將到來':'已結束'}</span><button className="icon-button"><ChevronRight size={17}/></button></div></div>})}</div>:<div className="empty-state">目前沒有你所選班級的考試。</div>}</>}

function SpeakingPage({content}){const [practice,setPractice]=useState('');const count=(type)=>content.filter(item=>item.type===type).length;return <><PageHeading eyebrow="SPEAKING STUDIO" title="口說練習" desc="聽一聽、跟讀單字與句子，熟悉老師提供的問答範例。"/><div className="speaking-hero"><div><div className="welcome-tag"><Headphones size={14}/> SPEAKING PRACTICE</div><h2>找到你的節奏，<br/>開口說英語。</h2><p>依老師建立的單字、句子與問答題庫練習。</p></div><div className="sound-visual"><div className="sound-circle"><Mic2 size={34}/></div><div className="sound-wave">{Array.from({length:25},(_,i)=><i key={i} style={{height:`${15+((i*29)%48)}px`}}/>)}</div><span>YOUR VOICE, YOUR PROGRESS</span></div></div><div className="section-heading"><h2>選擇練習內容</h2><span>題目數依老師題庫更新</span></div><div className="practice-grid"><PracticeCard number="01" icon={BookOpen} title="單字區" desc="聽單字音檔，練習發音與熟悉字義。" meta={`${count('word')} 個單字`} tint="mint" onClick={()=>setPractice('word')}/><PracticeCard number="02" icon={Volume2} title="句子區" desc="跟讀老師提供的句子音檔。" meta={`${count('sentence')} 個句子`} tint="peach" onClick={()=>setPractice('sentence')}/><PracticeCard number="03" icon={CircleHelp} title="問答區" desc="使用問答題目和範例音檔練習。" meta={`${count('question')} 道題目`} tint="lilac" onClick={()=>setPractice('question')}/></div>{practice&&<SpeakingPractice type={practice} content={content} onClose={()=>setPractice('')}/>}</>}
function PracticeCard({number,icon:Icon,title,desc,meta,tint,onClick}){return <button className="practice-card" onClick={onClick}><div className="practice-top"><span>{number} / PRACTICE</span><div className={`practice-icon ${tint}`}><Icon size={20}/></div></div><h3>{title}</h3><p>{desc}</p><div className="practice-bottom"><span>{meta}</span><span className="round-arrow"><ArrowUpRight size={15}/></span></div></button>}

function VocabPage({content,loading}){const [selected,setSelected]=useState('');const items=content.filter(item=>['word','quote'].includes(item.type));const groups=items.reduce((all,item)=>{const key=item.unit||'未分類';(all[key]??=[]).push(item);return all},{ });return <><PageHeading eyebrow="WORD POWER" title="單字和金句" desc="依老師設定的單元複習單字與金句。"/><div className="vocab-banner"><div><span className="banner-eyebrow">FIRESTORE CONTENT</span><h2>把新單字，變成你的日常。</h2><p>練習範圍會跟著老師新增的內容更新。</p></div></div><div className="section-heading"><h2>選擇練習範圍</h2><span>{items.length} 筆資料</span></div>{loading?<div className="empty-state">載入學習內容中…</div>:Object.keys(groups).length?<div className="unit-grid">{Object.entries(groups).map(([unit,rows])=><button type="button" className="unit-card unit-card-button" key={unit} onClick={()=>setSelected(unit)}><div className="unit-top"><span>學習範圍</span><span className="incomplete-tag">{rows.length} 筆</span></div><h3>{unit}</h3><p>{rows[0]?.topic||rows[0]?.title||'老師建立的學習內容'}</p><div className="unit-bottom"><span><BookOpen size={14}/>{rows.filter(row=>row.type==='word').length} 個單字 · {rows.filter(row=>row.type==='quote').length} 句金句</span></div><span className="text-btn">開始練習 <ArrowUpRight size={14}/></span></button>)}</div>:<div className="empty-state">目前沒有單字或金句內容，老師新增後會顯示在這裡。</div>}{selected&&<VocabPractice title={selected} items={groups[selected]||[]} onClose={()=>setSelected('')}/>}</>}

function GrammarPage({content,loading}){const files=content.filter(item=>item.type==='grammar');return <><PageHeading eyebrow="GRAMMAR NOTES" title="文法重點" desc="查看老師上傳的課堂 PDF 和複習資料。"/><div className="section-heading"><h2>文法講義</h2><span>{files.length} 份</span></div>{loading?<div className="empty-state">載入講義中…</div>:files.length?<div className="document-grid">{files.map((file,i)=><div className="doc-card" key={file.id}><div className={`pdf-thumb ${['mint','blue','peach','lilac'][i%4]}`}><FileText size={27}/><span>PDF</span><div className="pdf-lines"><i/><i/><i/><i/></div></div><div className="doc-copy"><span className="doc-unit">{file.unit||'文法重點'}</span><h3>{file.title||file.fileName||'講義'}</h3><p>{file.teacherName||'教師上傳'} · {file.createdAt?.toDate?file.createdAt.toDate().toLocaleDateString():'日期未記錄'}</p><div className="doc-bottom"><span><FileText size={13}/>{file.pageCount?`${file.pageCount} 頁`:'PDF'}</span>{file.fileKey&&<R2FileLink objectKey={file.fileKey} label="開啟講義"/>}{file.fileUrl&&!file.fileKey&&<a className="text-btn" href={file.fileUrl} target="_blank" rel="noreferrer">開啟講義 <ArrowUpRight size={14}/></a>}</div></div></div>)}</div>:<div className="empty-state">目前沒有文法 PDF。老師上傳後會顯示在這裡。</div>}</>}






function RankingLivePage({rankings,loading}){const rows=[...rankings].sort((a,b)=>(b.points||0)-(a.points||0));return <><PageHeading eyebrow="CLASS LEADERBOARD" title="排行榜" desc="依實際學習紀錄顯示班級積分。"/><div className="ranking-summary"><div><div className="welcome-tag"><Trophy size={14}/> CLASS LEADERBOARD</div><h2>每一次練習，<em>都算數。</em></h2><p>積分由已儲存的學習紀錄計算。</p></div></div><div className="panel leaderboard"><div className="panel-heading"><div><h3>班級排行榜</h3><p>Firestore 學習積分資料</p></div></div>{loading?<div className="empty-state">載入排行榜中…</div>:rows.length?rows.map((row,i)=><div className="rank-row" key={row.id}><span className={'rank-num '+(i<3?'top-three':'')}>{String(i+1).padStart(2,'0')}</span><div className="rank-avatar mini">{(row.displayName||row.name||'學')[0]}</div><b>{row.displayName||row.name||'學生'}</b><span className="rank-points">{row.points||0} XP</span></div>):<div className="empty-state">目前沒有排行榜資料。完成練習並儲存紀錄後會顯示在這裡。</div>}</div></>}
