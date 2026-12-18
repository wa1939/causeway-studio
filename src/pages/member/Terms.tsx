import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { MemberLayout } from '@/components/layout/MemberLayout';
import { OnboardingStepper } from '@/components/onboarding/OnboardingStepper';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { FileCheck, Scroll, AlertCircle } from 'lucide-react';
import { brand } from '@/config/brand';

const TERMS_VERSION = '4.0';

export default function TermsPage() {
  const navigate = useNavigate();
  const { memberId, refreshAuth, isAdmin, isCoordinator, user } = useAuth();
  const [isAccepted, setIsAccepted] = useState(false);
  const [hasScrolledToBottom, setHasScrolledToBottom] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [alreadyAccepted, setAlreadyAccepted] = useState(false);
  const [acceptedAt, setAcceptedAt] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function checkExistingAcceptance() {
      if (!memberId) {
        setIsLoading(false);
        return;
      }

      const { data } = await supabase
        .from('terms_acceptance')
        .select('accepted_at, terms_version')
        .eq('member_id', memberId)
        .single();

      if (data) {
        setAlreadyAccepted(true);
        setAcceptedAt(data.accepted_at);
      }
      setIsLoading(false);
    }

    checkExistingAcceptance();
  }, [memberId]);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const target = e.target as HTMLDivElement;
    const isAtBottom = target.scrollHeight - target.scrollTop <= target.clientHeight + 50;
    if (isAtBottom) {
      setHasScrolledToBottom(true);
    }
  };

  const handleAccept = async () => {
    if (!memberId) {
      toast.error('لم يتم العثور على بيانات العضو');
      return;
    }

    setIsSubmitting(true);

    try {
      // Insert terms acceptance
      // Note: IP address should be captured server-side in production (via edge function)
      // Here we only pass user_agent, ip_address will be null (column is nullable)
      const { error: termsError } = await supabase
        .from('terms_acceptance')
        .insert({
          member_id: memberId,
          user_id: user?.id,
          terms_version: TERMS_VERSION,
          user_agent: navigator.userAgent,
          // ip_address will be captured server-side or remain null
        });

      if (termsError) throw termsError;

      // Update member status
      const { error: updateError } = await supabase
        .from('members')
        .update({ status: 'terms_accepted' })
        .eq('id', memberId);

      if (updateError) throw updateError;

      // Log activity (IP should be captured server-side)
      await supabase.from('activity_events').insert({
        member_id: memberId,
        user_id: user?.id,
        event_type: 'terms_accept',
        event_data: { terms_version: TERMS_VERSION },
        user_agent: navigator.userAgent,
      });

      // Write to audit_log for compliance
      await supabase.from('audit_log').insert({
        user_id: user?.id,
        entity_type: 'terms_acceptance',
        entity_id: memberId,
        action: 'TERMS_ACCEPT',
        new_data: { terms_version: TERMS_VERSION, member_id: memberId },
        user_agent: navigator.userAgent,
      });

      await refreshAuth();
      toast.success('تم قبول شروط العضوية بنجاح');
      navigate('/member/profile');
    } catch (error: any) {
      toast.error(error.message || 'فشل حفظ الموافقة');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <MemberLayout>
        <div className="flex items-center justify-center py-12">
          <Scroll className="h-8 w-8 animate-spin text-accent" />
        </div>
      </MemberLayout>
    );
  }

  // Show admin/account task_lead preview mode
  if (!memberId && (isAdmin || isCoordinator)) {
    return (
      <MemberLayout>
        <div className="max-w-3xl mx-auto">
          <Card className="border-yellow-500/50 bg-yellow-500/10 mb-6">
            <CardHeader>
              <CardTitle className="text-yellow-600">وضع المعاينة</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                أنت تتصفح كمشرف. شروط العضوية معروضة أدناه للمعاينة فقط ولا يمكن التوقيع عليه.
              </p>
            </CardContent>
          </Card>
          {/* Show the terms content for preview */}
          <TermsContent
            hasScrolledToBottom={true}
            isAccepted={false}
            setIsAccepted={() => {}}
            handleScroll={() => {}}
            isSubmitting={false}
            handleAccept={() => {}}
            isPreview={true}
          />
        </div>
      </MemberLayout>
    );
  }

  if (alreadyAccepted) {
    return (
      <MemberLayout>
        <div className="max-w-3xl mx-auto">
          <Card>
            <CardContent className="py-12 text-center">
              <FileCheck className="h-16 w-16 text-success mx-auto mb-4" />
              <h2 className="text-2xl font-bold mb-2">تم قبول شروط العضوية مسبقاً</h2>
              <p className="text-muted-foreground mb-4">
                تم قبول شروط المشاركة بتاريخ {new Date(acceptedAt!).toLocaleDateString('ar-SA')}
              </p>
              <Button onClick={() => navigate('/member')}>
                العودة للوحة التحكم
              </Button>
            </CardContent>
          </Card>
        </div>
      </MemberLayout>
    );
  }

  return (
    <MemberLayout>
      <OnboardingStepper currentStep="terms" />
      <div className="max-w-3xl mx-auto mt-6">
        <TermsContent
          hasScrolledToBottom={hasScrolledToBottom}
          isAccepted={isAccepted}
          setIsAccepted={setIsAccepted}
          handleScroll={handleScroll}
          isSubmitting={isSubmitting}
          handleAccept={handleAccept}
          isPreview={false}
        />
      </div>
    </MemberLayout>
  );
}

interface TermsContentProps {
  hasScrolledToBottom: boolean;
  isAccepted: boolean;
  setIsAccepted: (v: boolean) => void;
  handleScroll: (e: React.UIEvent<HTMLDivElement>) => void;
  isSubmitting: boolean;
  handleAccept: () => void;
  isPreview: boolean;
}

function TermsContent({ hasScrolledToBottom, isAccepted, setIsAccepted, handleScroll, isSubmitting, handleAccept, isPreview }: TermsContentProps) {
  return (
    <Card>
      <CardHeader className="text-center border-b">
        <div className="flex justify-center mb-4">
          <Scroll className="h-12 w-12 text-accent" />
        </div>
        <CardTitle className="text-2xl">شروط المشاركة في مساحة "{brand.name}"</CardTitle>
        <p className="text-sm text-muted-foreground">
          ({brand.name} Participation Terms)
        </p>
      </CardHeader>

      <CardContent className="p-0">
        <ScrollArea
          className="h-[400px] p-6"
          onScrollCapture={handleScroll}
        >
          <div className="prose prose-sm dark:prose-invert max-w-none text-right" dir="rtl">
            <h3 className="text-lg font-bold mb-4">مقدمة</h3>
            <p className="mb-4 leading-relaxed">
              مساحة "{brand.name}" مساحة لإدارة البرامج: تجمع المسارات والمهام والجلسات في مكان واحد، وتمنح كل عضو خطوة تالية واضحة.
              يدير المساحة فريق من مشرفي المساحة ومسؤولي المهام والمنسّقين، وكلهم يعملون على أن تصل إلى نهاية البرنامج بإنجاز معلن.
            </p>

            <p className="mb-4 font-semibold">
              بصفتك عضوًا في البرنامج، فإنك تقر وتوافق على ما يلي:
            </p>

            <h4 className="text-md font-bold mt-6 mb-3">الالتزامات</h4>
            <p className="mb-4 leading-relaxed">
              تشارك في الأنشطة والمهام التي تختارها بنفسك، وتسلّم ما تعهدت به في وقته، وتُبلّغ مسؤول المهام أو منسّقك عند أي تعثر قبل أن يتحول إلى تأخير.
            </p>

            <h4 className="text-md font-bold mt-6 mb-3">مشاركة البيانات</h4>
            <p className="mb-4 leading-relaxed">
              أوافق أن يطّلع مشرفو المساحة ومسؤولو المهام والمنسّقون على ملفي ومهاراتي ومرفقاتي وتقدّمي في المسارات، لأغراض متابعة البرنامج ومراجعة التسليمات وإعداد تقارير التقدم.
            </p>

            <h4 className="text-md font-bold mt-6 mb-3">احترام الآخرين</h4>
            <p className="mb-4 leading-relaxed">
              أتعامل باحترام مع الأعضاء والموجّهين ومسؤولي المهام، ولا أشارك أعمال الآخرين أو بياناتهم خارج المساحة دون إذنهم.
            </p>

            <div className="bg-muted/50 p-4 rounded-lg border mt-6">
              <h4 className="text-md font-bold mb-2">الإقرار الإلكتروني</h4>
              <p className="text-sm leading-relaxed">
                بواسطة النقر على "أوافق وألتزم"، فإنني أقر باطلاعي وفهمي الكامل لهذه الشروط، وأوافق على مشاركة بياناتي ضمن نطاق المساحة كما هو موضح أعلاه.
                يمكنني سحب موافقتي بإبلاغ منسّقي في أي وقت، مع العلم أن ذلك قد ينهي عضوتي في بعض الأنشطة.
              </p>
            </div>
          </div>
        </ScrollArea>
      </CardContent>

      {!isPreview && (
        <CardFooter className="flex-col gap-4 border-t p-6">
          {!hasScrolledToBottom && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <AlertCircle className="h-4 w-4" />
              يرجى قراءة شروط العضوية كاملاً قبل الموافقة
            </div>
          )}

          <div className="flex items-center gap-3 w-full">
            <Checkbox
              id="accept"
              checked={isAccepted}
              onCheckedChange={(checked) => setIsAccepted(checked === true)}
              disabled={!hasScrolledToBottom}
            />
            <label
              htmlFor="accept"
              className={`text-sm cursor-pointer ${!hasScrolledToBottom ? 'text-muted-foreground' : ''}`}
            >
              أقر بأنني قرأت وفهمت جميع بنود شروط العضوية وأوافق عليها
            </label>
          </div>

          <Button
            className="w-full"
            size="lg"
            onClick={handleAccept}
            disabled={!isAccepted || isSubmitting}
          >
            {isSubmitting ? 'جاري الحفظ...' : 'أوافق وألتزم'}
          </Button>
        </CardFooter>
      )}
    </Card>
  );
}
