<p align="center">
  <img src="docs/branding/masthead.svg" width="100%" alt="Causeway · Project studio">
</p>

<p align="center" dir="rtl">
  <strong>Causeway | استوديو المشاريع</strong><br>
  <span dir="rtl">اختر مهمة، وسلّم عملك، وتابع ملاحظات المراجع ونقاطك.</span>
</p>

<p align="center">
  <a href="README.md#features"><img src="docs/branding/badge-app.svg" height="24" alt="app: Web"></a>
  <a href="README.md"><img src="docs/branding/badge-ui.svg" height="24" alt="ui: Arabic RTL"></a>
  <a href="docs/ARCHITECTURE.md"><img src="docs/branding/badge-stack.svg" height="24" alt="stack: React 18"></a>
  <a href="README.md#single-sign-on"><img src="docs/branding/badge-auth.svg" height="24" alt="auth: Supabase"></a>
  <a href="LICENSE"><img src="docs/branding/badge-code.svg" height="24" alt="code: Apache 2.0"></a>
</p>

<p align="center" dir="rtl"><a href="docs/TOUR.md">جولة مصوّرة</a> · <a href="docs/AUTHENTICATION.md">تسجيل الدخول الموحّد</a> · <a href="docs/DEPLOYMENT.md">دليل الاستضافة</a> · <a href="README.md">English</a></p>

<div dir="rtl">

مساحة عربية لإدارة العمل المشترك. يختار العضو مهمة ويطّلع على متطلباتها وموعدها، ثم يرسل عمله للمراجعة. يراجعه مسؤول المهام ويعتمده أو يعيده بملاحظة، ويتابع المنسّق تقدّم مجموعته.

<p align="center" dir="ltr">
  <a href="docs/assets/tour-tasks.png"><img src="docs/assets/tour-tasks.png" alt="لوحة المهام حسب المرحلة والمجال" width="920"></a>
</p>
<p align="center" dir="rtl"><sub><b>1</b> لوحة المهام حسب المرحلة والمجال</sub></p>

الصور لواجهات التطبيق الفعلية ببيانات معرض افتراضي. اختر الصورة لعرضها بالحجم الكامل.

## جرّب الأدوار الأربعة

تحتاج إلى Node.js 22 وnpm. لا تتطلب التجربة المحلية حسابًا أو اتصالًا بخدمة ذكاء اصطناعي.

<div dir="ltr">

```sh
git clone https://github.com/wa1939/causeway-studio.git
cd causeway-studio
npm ci
npx vite --config fixtures/vite.config.ts
```

</div>

- **[العضو](http://127.0.0.1:4731/member/tasks?as=member):** افتح «متاحة»، واختر مهمة لتراجع شروط الحجز. افتح «مسودة مخطط قاعة العرض» لمعرفة المطلوب والموعد ووسيلة التواصل مع المراجع.
- **[مسؤول المهام](http://127.0.0.1:4731/task-lead?as=task_lead):** انشر مهمة بمتطلبات واضحة، وافتح أقدم تسليم في قائمة المراجعة. يمكنك الاعتماد مع تقييم أو الإعادة بملاحظة.
- **[المنسّق](http://127.0.0.1:4731/coordinator?as=coordinator):** تابع نشاط مجموعتك وتعرّف على الأعضاء الذين يحتاجون إلى مساعدة.
- **[مسؤول الاستوديو](http://127.0.0.1:4731/admin?as=admin):** استورد قائمة الأعضاء من Excel، وراجع البيانات قبل تأكيد الاستيراد، ثم وزّع الأدوار واضبط قواعد النقاط.

تعمل كل تجربة على بيانات محلية مستقلة. لا ينتقل التسليم من تجربة العضو إلى تجربة المراجع.

## من اختيار المهمة إلى تسليمها

<p align="center" dir="ltr">
  <a href="docs/assets/tour-submit.png"><img src="docs/assets/tour-submit.png" alt="نموذج إرسال العمل للمراجعة" width="850"></a>
</p>
<p align="center" dir="rtl"><sub><b>1</b> نموذج إرسال العمل للمراجعة</sub></p>

أضف رابط العمل في نموذج التسليم. إذا تعذّر الإرسال، يبقى الرابط في النموذج حتى تعيد المحاولة. راجع [سجل التقييمات](docs/assets/tour-history.png) لمعرفة القرار، و[سجل النقاط](docs/assets/tour-points.png) لمعرفة النقاط المضافة.

## المسارات والمتابعة

اختر من بين المهام وورش العمل والتحديات وحلقات التعلّم والمشاريع الجماعية والإرشاد. دوّن لقاءات المتابعة، وأرفق الشهادات، واطّلع على ملفاتك وسجلك. تتيح لوحة الإدارة متابعة المشاركة والالتزامات والمصروفات.

## خطط اختيارية بالذكاء الاصطناعي

لا تحتاج إدارة المهام والمراجعات إلى نموذج ذكاء اصطناعي. لتفعيل الخطط الشخصية، اضبط المزوّد والنموذج على الخادم. يدعم التطبيق OpenAI وAnthropic وGemini وAzure وOllama وخدمات متوافقة مع واجهة OpenAI. راجع البيانات التي سيستقبلها المزوّد قبل تفعيل الميزة. [دليل الإعداد](docs/CONFIGURATION.md#bring-your-own-ai)

## تسجيل الدخول الموحّد

اختر مزوّدًا واحدًا للاستوديو. يمكنك استخدام Google أو Microsoft أو مزوّد OpenID Connect. وللدخول عبر SAML، حدّد نطاق الاتصال في `VITE_SSO_DOMAIN`. بعد الدخول، ينتقل كل مستخدم إلى مساحة دوره.

<p align="center" dir="ltr">
  <a href="docs/assets/production-login.png"><img src="docs/assets/production-login.png" alt="الدخول بالبريد" width="248"></a>&ensp;
  <a href="docs/assets/sso-mixed-ar-360.png"><img src="docs/assets/sso-mixed-ar-360.png" alt="البريد أو حساب Microsoft" width="248"></a>&ensp;
  <a href="docs/assets/sso-only-ar-360.png"><img src="docs/assets/sso-only-ar-360.png" alt="تسجيل الدخول الموحّد فقط" width="248"></a>
</p>
<p align="center" dir="rtl"><sub><b>1</b> الدخول بالبريد &nbsp; · &nbsp; <b>2</b> البريد أو حساب Microsoft &nbsp; · &nbsp; <b>3</b> تسجيل الدخول الموحّد فقط</sub></p>

مثال على إظهار زر الدخول بحساب Microsoft إلى جانب نموذج البريد وكلمة المرور:

<div dir="ltr">

```dotenv
VITE_SSO_PROVIDER=azure
VITE_SSO_LABEL="الدخول بحساب Microsoft"
VITE_SSO_SCOPES="openid email profile"
VITE_SSO_ONLY=false
```

</div>

فعّل المزوّد في Supabase أولًا، ثم أضف القيم إلى `.env.local` وأعد تشغيل خادم التطوير أو بناء التطبيق. سجّل لدى Microsoft عنوان العودة الذي يعرضه Supabase. وفي إعدادات Supabase، أضف عنوان موقعك متبوعًا بالمسار `/login` إلى قائمة عناوين العودة المسموح بها.

الصور توضح خيارات الدخول فقط. جرّب الدخول بحساب حقيقي في بيئة اختبار قبل إخفاء نموذج كلمة المرور. لا تضع أسرار المزوّد في متغيرات `VITE_`.

[دليل إعداد تسجيل الدخول الموحّد](docs/AUTHENTICATION.md#compare-sign-in-modes) · [اختبار الدخول](docs/AUTHENTICATION.md#verify-a-sign-in)

## الاستضافة والخصوصية

أنشئ مشروع Supabase مستقلًا، وطبّق ترحيلات قاعدة البيانات، واضبط خدمات الخادم قبل دعوة المستخدمين. انسخ `.env.example` إلى `.env.local`، وضع رابط المشروع والمفتاح المخصّص للنشر في إعدادات المتصفح فقط. احتفظ بمفاتيح الخادم في مخزن الأسرار.

أنشئ حساب المسؤول الأول واضبط عنوان المرسل. جرّب صلاحيات كل دور بحساب مستقل قبل استيراد قائمة الأعضاء أو رفع ملفاتهم.

<div dir="ltr">

```sh
npm run typecheck
npm run lint
npm test
npm run build
```

</div>

انشر محتويات `dist/` عبر HTTPS. [دليل الاستضافة](docs/DEPLOYMENT.md) · [الخصائص](docs/FEATURES.md) · [كل الصور](docs/TOUR.md) · [سياسة الأمان](SECURITY.md)

[المساهمة](CONTRIBUTING.md) · [الترخيص](LICENSE) · [English](README.md)

تطوير [Waleed Alhamed](https://walhamed.com/)

</div>
