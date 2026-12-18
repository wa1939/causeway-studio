import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';
import { SheetsMark, BrandMark } from '@/components/brand/BrandMark';
import { brand } from '@/config/brand';
import { getLoginModes } from '@/lib/sso';
import { postLoginPath } from '@/lib/access';

const COVERS = [
  { n: '٠١', title: 'اختر مهمة', text: 'تصفّح المسارات والمهام المنشورة واختر ما يناسب وقتك واهتمامك.' },
  { n: '٠٢', title: 'اصنع شيئًا', text: 'اعمل على مهمة واحدة واضحة: ساعات معلومة، موعد معلوم، ومخرج ملموس.' },
  { n: '٠٣', title: 'سلّم وستسمع رأيًا', text: 'أرسل عملك للمراجعة، وستصلك ملاحظات محددة من مسؤول المهام.' },
  { n: '٠٤', title: 'تتبّع مراحلك', text: 'كل تسليم معتمد يقرّبك من الإنجاز التالي، ونقاطك تكبر مع كل خطوة.' },
];

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [pendingRedirect, setPendingRedirect] = useState(false);
  const { signIn, signInWithSso, isAdmin, isTaskLead, isCoordinator, user, isLoading: authLoading, memberId, memberInfo } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    if (pendingRedirect && user && !authLoading) {
      const timer = setTimeout(() => {
        navigate(postLoginPath({ isAdmin, isCoordinator, isTaskLead, hasMemberRecord: !!memberId, termsAccepted: !!memberInfo?.terms_accepted }), { replace: true });
        setPendingRedirect(false);
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [pendingRedirect, user, authLoading, isAdmin, isCoordinator, isTaskLead, memberId, memberInfo, navigate]);

  useEffect(() => {
    if (!authLoading && user && !pendingRedirect) {
      navigate(postLoginPath({ isAdmin, isCoordinator, isTaskLead, hasMemberRecord: !!memberId, termsAccepted: !!memberInfo?.terms_accepted }), { replace: true });
    }
  }, [authLoading, user, isAdmin, isCoordinator, isTaskLead, memberId, memberInfo, navigate, pendingRedirect]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    const { error } = await signIn(email, password);
    if (error) {
      toast({ variant: 'destructive', title: 'فشل تسجيل الدخول', description: 'البريد الإلكتروني أو كلمة المرور غير صحيحة' });
      setIsLoading(false);
      return;
    }
    setPendingRedirect(true);
  };

  const handleSso = async () => {
    setIsLoading(true);
    const { error } = await signInWithSso();
    if (error) {
      toast({ variant: 'destructive', title: 'فشل تسجيل الدخول الموحد', description: error.message });
      setIsLoading(false);
    }
  };

  const { showPasswordForm, showSsoButton } = getLoginModes(brand.sso);
  const busy = isLoading || pendingRedirect;

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(420px,560px)]">
      {/* Cover */}
      <section className="relative order-2 flex flex-col justify-between overflow-hidden border-t border-ink/15 p-6 md:p-12 lg:order-1 lg:min-h-screen lg:border-l lg:border-t-0">
        <BrandMark to="" />
        <div className="max-w-2xl py-10 lg:py-0">
          <p className="kicker mb-5">{brand.tagline.ar}</p>
          <h1 className="display max-w-xl" style={{ fontSize: 'clamp(2.25rem, 1.4rem + 3.4vw, 4.25rem)' }}>اختر مهمة، أنجزها، وشارك عملك.</h1>
          <p className="lede mt-6">مساحة واحدة لأعضاء المجموعة ومسؤولي المهام: العمل الحالي أمامك، المراجعات في صندوق واحد، والملفات في مكانها.</p>
        </div>
        <ol className="grid gap-px border border-border bg-border sm:grid-cols-2 xl:grid-cols-4">
          {COVERS.map((c) => (
            <li key={c.n} className="bg-canvas p-4">
              <span className="num text-[12px] font-semibold text-grape">{c.n}</span>
              <p className="mt-2 text-[15px] font-semibold">{c.title}</p>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">{c.text}</p>
            </li>
          ))}
        </ol>
        <div className="pointer-events-none absolute -left-10 top-10 hidden opacity-70 lg:block" aria-hidden="true"><SheetsMark size={220} /></div>
      </section>

      {/* Sign-in */}
      <section className="order-1 flex items-center p-6 pt-10 md:p-12 lg:order-2">
        <div className="w-full max-w-md">
          <p className="kicker mb-3">الدخول</p>
          <h2 className="text-[28px] font-bold leading-tight">أهلًا بعودتك إلى الاستوديو</h2>
          <p className="mt-2 text-[14px] text-ink-soft">أدخل بياناتك للمتابعة من حيث توقفت.</p>

          <div className="mt-8 space-y-3">
            {showSsoButton && (
              <button type="button" onClick={handleSso} disabled={busy} className="btn-ink w-full">
                {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                {brand.sso.label}
              </button>
            )}
            {showSsoButton && showPasswordForm && (
              <div className="flex items-center gap-3 py-2 text-[12px] text-ink-soft"><span className="rule flex-1" />أو بالبريد الإلكتروني<span className="rule flex-1" /></div>
            )}
            {showPasswordForm && (
              <form onSubmit={handleSubmit} className="space-y-4 border-t border-border pt-6">
                <label className="block">
                  <span className="mb-1.5 block text-[13px] font-medium">البريد الإلكتروني</span>
                  <input id="email" type="email" dir="ltr" autoComplete="email" placeholder="name@example.org" value={email} onChange={(e) => setEmail(e.target.value)} required className="field" />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-[13px] font-medium">كلمة المرور</span>
                  <input id="password" type="password" dir="ltr" autoComplete="current-password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required className="field" />
                </label>
                <button type="submit" disabled={busy} className="btn-grape w-full">
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  {pendingRedirect ? 'جاري التحويل…' : 'دخول'}
                </button>
                <Link to="/forgot-password" className="inline-block text-[13px] text-ink-soft underline-offset-4 hover:text-grape hover:underline">نسيت كلمة المرور؟</Link>
              </form>
            )}
          </div>
          <p className="mt-10 text-[12px] text-ink-soft">{brand.footer.copyright} · جميع الحقوق محفوظة</p>
        </div>
      </section>
    </div>
  );
}
