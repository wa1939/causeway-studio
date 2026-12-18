import { useState, useEffect, useRef } from 'react';
import { MemberLayout } from '@/components/layout/MemberLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { ScrollArea } from '@/components/ui/scroll-area';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import {
  Brain,
  Loader2,
  RefreshCw,
  Download,
  Sparkles,
  Target,
  Calendar,
  TrendingUp,
  History,
  Upload,
  FileText,
} from 'lucide-react';
import { format } from 'date-fns';
import { ar } from 'date-fns/locale';

interface DevelopmentPlan {
  id: string;
  member_id: string;
  learning_goal: string | null;
  plan_content: string;
  generated_at: string;
  version: number;
  created_at: string;
}

type CvInputMode = 'none' | 'file' | 'text';

export default function DevelopmentPlanPage() {
  const { memberId, isAdmin, isCoordinator, session } = useAuth();
  const [isGenerating, setIsGenerating] = useState(false);
  const [plans, setPlans] = useState<DevelopmentPlan[]>([]);
  const [currentPlan, setCurrentPlan] = useState<DevelopmentPlan | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [wantsLearningShift, setWantsLearningShift] = useState(false);
  const [desiredLearning, setDesiredLearning] = useState('');
  const [showHistory, setShowHistory] = useState(false);

  // Attachment input states
  const [attachmentInputMode, setCvInputMode] = useState<CvInputMode>('none');
  const [attachmentFile, setCvFile] = useState<File | null>(null);
  const [attachmentText, setCvText] = useState('');
  const [extraNotes, setExtraNotes] = useState('');
  const [ocrProgress, setOcrProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (memberId) {
      fetchPlans();
    }
  }, [memberId]);

  const fetchPlans = async () => {
    if (!memberId) return;

    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('development_plans')
        .select('*')
        .eq('member_id', memberId)
        .order('version', { ascending: false });

      if (error) throw error;

      const typedData = data as unknown as DevelopmentPlan[];
      setPlans(typedData);
      if (typedData.length > 0) {
        setCurrentPlan(typedData[0]);
      }
    } catch (error: unknown) {
      console.error('Error fetching plans:', error);
    } finally {
      setIsLoading(false);
    }
  };
  // Load pdf.js for PDF conversion
  const loadPdfJs = (): Promise<void> => {
    return new Promise((resolve, reject) => {
      if ((window as any).pdfjsLib) {
        resolve();
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
      script.onload = () => {
        (window as any).pdfjsLib.GlobalWorkerOptions.workerSrc =
          'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        resolve();
      };
      script.onerror = reject;
      document.head.appendChild(script);
    });
  };

  // Convert PDF to image data URL
  const pdfToImageDataUrl = async (file: File): Promise<string> => {
    await loadPdfJs();
    const pdfjsLib = (window as any).pdfjsLib;

    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const page = await pdf.getPage(1);
    const viewport = page.getViewport({ scale: 2 });

    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;

    return canvas.toDataURL('image/png');
  };

  // Load Tesseract.js library dynamically
  const loadTesseract = (): Promise<void> => {
    return new Promise((resolve, reject) => {
      if ((window as any).Tesseract) {
        resolve();
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
      script.onload = () => resolve();
      script.onerror = reject;
      document.head.appendChild(script);
    });
  };

  // OCR using Tesseract.js with progress updates
  const extractTextWithTesseract = async (file: File): Promise<string> => {
    await loadTesseract();
    const Tesseract = (window as any).Tesseract;

    setOcrProgress(0);

    // Convert PDF to image first, otherwise use file directly
    let imageData: string | File = file;
    if (file.type === 'application/pdf') {
      toast.info('جاري تحويل PDF...');
      imageData = await pdfToImageDataUrl(file);
    }

    const result = await Tesseract.recognize(imageData, 'eng', {
      logger: (m: any) => {
        if (m.status === 'recognizing text') {
          const progress = Math.round(m.progress * 100);
          setOcrProgress(progress);
          toast.info(`استخراج النص: ${progress}%`, { id: 'ocr-progress' });
        }
      }
    });

    setOcrProgress(100);
    return result.data.text.trim();
  };

  const generatePlan = async () => {
    if (!memberId) {
      toast.error('يرجى تسجيل الدخول أولاً');
      return;
    }
    if (!import.meta.env.VITE_SUPABASE_URL) {
      toast.error('إعدادات Supabase غير متوفرة');
      return;
    }
    if (!session) {
      toast.error('انتهت الجلسة، يرجى تسجيل الدخول مجدداً');
      return;
    }

    setIsGenerating(true);
    try {
      let attachmentContent = '';

      // Extract text from file if provided
      if (attachmentInputMode === 'file' && attachmentFile) {
        attachmentContent = await extractTextWithTesseract(attachmentFile);
      } else if (attachmentInputMode === 'text' && attachmentText.trim()) {
        attachmentContent = attachmentText.trim();
      }

      // Build request body
      const body: Record<string, unknown> = {
        member_id: memberId,
        attachment_text: attachmentContent || undefined,
        extra_notes: extraNotes.trim() || undefined,
        learning_goal: wantsLearningShift ? desiredLearning : null,
      };

      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-development-plan`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // The function verifies the caller and only allows the member themself or admin/account task_lead.
          Authorization: `Bearer ${session.access_token}`,
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        },
        body: JSON.stringify(body),
      });

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        const message = result?.error || `خطأ من الدالة (${response.status})`;
        throw new Error(message);
      }

      if (result?.error) {
        throw new Error(result.error);
      }

      toast.success('تم إنشاء خطتي بنجاح!');
      await fetchPlans();
    } catch (error: unknown) {
      console.error('Error generating plan:', error);
      toast.error((error as Error).message || 'فشل تحديث خطتي');
    } finally {
      setIsGenerating(false);
    }
  };

  const downloadPlan = () => {
    if (!currentPlan) return;

    const blob = new Blob([currentPlan.plan_content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `خطة_التطوير_v${currentPlan.version}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setCvFile(file);
    }
  };

  // Admin/Account TaskLead preview mode
  if (!memberId && (isAdmin || isCoordinator)) {
    return (
      <MemberLayout>
        <Card className="border-yellow-500 bg-yellow-50">
          <CardContent className="py-8 text-center">
            <Brain className="h-12 w-12 mx-auto mb-4 text-yellow-600" />
            <h2 className="text-xl font-bold mb-2">وضع المعاينة</h2>
            <p className="text-muted-foreground">
              أنت تتصفح كمشرف. هذه الصفحة تعرض خطط الأعضاء.
            </p>
          </CardContent>
        </Card>
      </MemberLayout>
    );
  }

  return (
    <MemberLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3">
              <Brain className="h-8 w-8 text-primary" />
              خطتي
            </h1>
            <p className="text-muted-foreground">
              خطة مخصصة بالذكاء الاصطناعي بناءً على ملفك الشخصي
            </p>
          </div>
          {plans.length > 1 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowHistory(!showHistory)}
            >
              <History className="ml-2 h-4 w-4" />
              {showHistory ? 'إخفاء السجل' : `عرض السجل (${plans.length})`}
            </Button>
          )}
        </div>

        {/* Generate New Plan Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              إنشاء خطة جديدة
            </CardTitle>
            <CardDescription>
              الذكاء الاصطناعي سيحلل ملفك الشخصي ومهاراتك وشهاداتك لإنشاء خطة مخصصة
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Attachment Input Section */}
            <div className="p-4 rounded-lg bg-muted space-y-4">
              <Label className="text-base font-medium">المرفقات (اختياري)</Label>
              <RadioGroup
                value={attachmentInputMode}
                onValueChange={(v) => setCvInputMode(v as CvInputMode)}
                className="flex flex-wrap gap-4"
              >
                <div className="flex items-center space-x-2 space-x-reverse">
                  <RadioGroupItem value="none" id="attachment-none" />
                  <Label htmlFor="attachment-none" className="cursor-pointer">بدون مرفق</Label>
                </div>
                <div className="flex items-center space-x-2 space-x-reverse">
                  <RadioGroupItem value="file" id="attachment-file" />
                  <Label htmlFor="attachment-file" className="cursor-pointer">رفع ملف</Label>
                </div>
                <div className="flex items-center space-x-2 space-x-reverse">
                  <RadioGroupItem value="text" id="attachment-text" />
                  <Label htmlFor="attachment-text" className="cursor-pointer">إدخال نص</Label>
                </div>
              </RadioGroup>

              {attachmentInputMode === 'file' && (
                <div className="space-y-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,.pdf"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <Button
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full"
                  >
                    <Upload className="ml-2 h-4 w-4" />
                    {attachmentFile ? attachmentFile.name : 'اختر ملف المرفقات'}
                  </Button>
                  <p className="text-xs text-muted-foreground">
                    يدعم: صور (PNG, JPG) أو PDF
                  </p>
                </div>
              )}

              {attachmentInputMode === 'text' && (
                <div className="space-y-2">
                  <Textarea
                    placeholder="الصق محتوى المرفقات هنا..."
                    value={attachmentText}
                    onChange={(e) => setCvText(e.target.value)}
                    rows={6}
                  />
                </div>
              )}
            </div>

            {/* Learning Shift Section */}
            <div className="flex items-center justify-between p-4 rounded-lg bg-muted">
              <div className="flex items-center gap-3">
                <Target className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="font-medium">هل تريد التطور نحو مهارة أو مجال مختلف؟</p>
                  <p className="text-sm text-muted-foreground">
                    إذا كنت تريد التطور نحو مهارة أو مجال مختلف
                  </p>
                </div>
              </div>
              <Switch
                checked={wantsLearningShift}
                onCheckedChange={setWantsLearningShift}
              />
            </div>

            {wantsLearningShift && (
              <div className="space-y-2">
                <Label>المهارة أو المجال المستهدف</Label>
                <Input
                  placeholder="مثال: مدير مشاريع، محلل بيانات، مطور برمجيات..."
                  value={desiredLearning}
                  onChange={(e) => setDesiredLearning(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  اذكر المهارة أو المجال الذي تطمح للانتقال إليه
                </p>
              </div>
            )}

            {/* Extra Notes */}
            <div className="space-y-2">
              <Label>ملاحظات إضافية (اختياري)</Label>
              <Textarea
                placeholder="أضف أي معلومات إضافية تريد من الذكاء الاصطناعي أن يأخذها بعين الاعتبار..."
                value={extraNotes}
                onChange={(e) => setExtraNotes(e.target.value)}
                rows={3}
              />
            </div>


            <Button
              onClick={generatePlan}
              disabled={isGenerating || (wantsLearningShift && !desiredLearning.trim()) || (attachmentInputMode === 'file' && !attachmentFile) || (attachmentInputMode === 'text' && !attachmentText.trim())}
              className="w-full"
              size="lg"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="ml-2 h-5 w-5 animate-spin" />
                  جاري إنشاء الخطة...
                </>
              ) : currentPlan ? (
                <>
                  <RefreshCw className="ml-2 h-5 w-5" />
                  إنشاء خطة جديدة
                </>
              ) : (
                <>
                  <Sparkles className="ml-2 h-5 w-5" />
                  إنشاء خطتي
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* History Sidebar */}
        {showHistory && plans.length > 1 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">سجل الخطط السابقة</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {plans.map((plan) => (
                  <button
                    key={plan.id}
                    onClick={() => setCurrentPlan(plan)}
                    className={`w-full p-3 rounded-lg text-right transition-colors ${currentPlan?.id === plan.id
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted hover:bg-muted/80'
                      }`}
                  >
                    <div className="flex items-center justify-between">
                      <Badge variant={currentPlan?.id === plan.id ? 'secondary' : 'outline'}>
                        v{plan.version}
                      </Badge>
                      <span className="text-sm">
                        {format(new Date(plan.generated_at), 'dd MMM yyyy', { locale: ar })}
                      </span>
                    </div>
                    {plan.learning_goal && (
                      <p className="text-xs mt-1 opacity-80">
                        الهدف: {plan.learning_goal}
                      </p>
                    )}
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Current Plan Display */}
        {isLoading ? (
          <Card>
            <CardContent className="py-12">
              <div className="flex flex-col items-center gap-4">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                <p className="text-muted-foreground">جاري تحميل الخطة...</p>
              </div>
            </CardContent>
          </Card>
        ) : currentPlan ? (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <TrendingUp className="h-5 w-5 text-primary" />
                    خطتي
                    <Badge variant="outline">الإصدار {currentPlan.version}</Badge>
                  </CardTitle>
                  <CardDescription className="flex items-center gap-2 mt-1">
                    <Calendar className="h-4 w-4" />
                    تم الإنشاء: {format(new Date(currentPlan.generated_at), 'dd MMMM yyyy', { locale: ar })}
                    {currentPlan.learning_goal && (
                      <Badge variant="secondary" className="mr-2">
                        الهدف: {currentPlan.learning_goal}
                      </Badge>
                    )}
                  </CardDescription>
                </div>
                <Button variant="outline" size="sm" onClick={downloadPlan}>
                  <Download className="ml-2 h-4 w-4" />
                  تحميل
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[600px] w-full rounded-lg border p-4">
                <div className="prose prose-sm max-w-none dark:prose-invert" dir="rtl">
                  {currentPlan.plan_content.split('\n').map((line, index) => {
                    if (line.startsWith('# ')) {
                      return <h1 key={index} className="text-2xl font-bold mt-6 mb-4 text-primary">{line.replace('# ', '')}</h1>;
                    }
                    if (line.startsWith('## ')) {
                      return <h2 key={index} className="text-xl font-bold mt-5 mb-3 text-primary/90">{line.replace('## ', '')}</h2>;
                    }
                    if (line.startsWith('### ')) {
                      return <h3 key={index} className="text-lg font-semibold mt-4 mb-2">{line.replace('### ', '')}</h3>;
                    }
                    if (line.startsWith('- ') || line.startsWith('* ')) {
                      return <li key={index} className="mr-4 mb-1">{line.replace(/^[-*] /, '')}</li>;
                    }
                    if (line.match(/^\d+\. /)) {
                      return <li key={index} className="mr-4 mb-1 list-decimal">{line.replace(/^\d+\. /, '')}</li>;
                    }
                    if (line.startsWith('**') && line.endsWith('**')) {
                      return <p key={index} className="font-bold mb-2">{line.replace(/\*\*/g, '')}</p>;
                    }
                    if (line.trim() === '') {
                      return <br key={index} />;
                    }
                    return <p key={index} className="mb-2 leading-relaxed">{line}</p>;
                  })}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="py-12">
              <div className="flex flex-col items-center gap-4 text-center">
                <div className="p-4 rounded-full bg-primary/10">
                  <Brain className="h-12 w-12 text-primary" />
                </div>
                <h3 className="text-xl font-semibold">لم يتم إنشاء خطة بعد</h3>
                <p className="text-muted-foreground max-w-md">
                  انقر على "إنشاء خطتي" لإنشاء خطة مخصصة بالذكاء الاصطناعي
                  بناءً على ملفك الشخصي ومهاراتك وأهدافك في التعلّم.
                </p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </MemberLayout>
  );
}
