import { MemberLayout } from '@/components/layout/MemberLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Link } from 'react-router-dom';
import { FileText, Scroll, Upload, Layers } from 'lucide-react';

export default function DocumentsPage() {
  const resources = [
    {
      title: 'ميثاق البرنامج',
      description: 'راجع شروط العضوية كاملة وأعد قراءته عند الحاجة.',
      icon: Scroll,
      action: (
        <Button asChild variant="outline" size="sm">
          <Link to="/member/terms">عرض شروط العضوية</Link>
        </Button>
      ),
    },
    {
      title: 'المرفقات',
      description: 'حمّل أحدث نسخة لضمان جاهزية ترشيحك.',
      icon: Upload,
      action: (
        <Button asChild variant="outline" size="sm">
          <Link to="/member/profile">رفع / تحديث</Link>
        </Button>
      ),
    },
    {
      title: 'تفضيلات المسارات',
      description: 'راجع المسارات التي اخترتها أو حدّث أولوياتك.',
      icon: Layers,
      action: (
        <Button asChild variant="outline" size="sm">
          <Link to="/member/tracks">تحديث المسارات</Link>
        </Button>
      ),
    },
  ];

  return (
    <MemberLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">المستندات والمراجع</h1>
          <p className="text-muted-foreground">
            كل ما تحتاجه لإكمال ملفك في مكان واحد.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {resources.map((item) => (
            <Card key={item.title}>
              <CardHeader className="flex items-center gap-3">
                <div className="rounded-lg bg-muted p-2">
                  <item.icon className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-lg">{item.title}</CardTitle>
                  <p className="text-sm text-muted-foreground">{item.description}</p>
                </div>
              </CardHeader>
              <CardContent>{item.action}</CardContent>
            </Card>
          ))}
        </div>

        <Card>
          <CardHeader className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-accent" />
            <CardTitle>نصائح عامة</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>• حدّث بيانات الاتصال بشكل دوري لضمان التواصل معك بسهولة.</p>
            <p>• احرص على أن تكون المرفقات بصيغة PDF أو Word وبحجم أقل من 5MB.</p>
            <p>• يمكنك العودة للميثاق في أي وقت للتأكد من الالتزامات والمتطلبات.</p>
          </CardContent>
        </Card>
      </div>
    </MemberLayout>
  );
}
