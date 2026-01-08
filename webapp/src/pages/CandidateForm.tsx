import { useState, useEffect, useCallback } from 'react';

declare global {
  interface Window {
    Telegram: {
      WebApp: {
        ready: () => void;
        expand: () => void;
        close: () => void;
        sendData: (data: string) => void;
        MainButton: {
          text: string;
          show: () => void;
          hide: () => void;
          onClick: (callback: () => void) => void;
          offClick: (callback: () => void) => void;
          enable: () => void;
          disable: () => void;
          setParams: (params: { text?: string; color?: string; text_color?: string; is_active?: boolean; is_visible?: boolean }) => void;
        };
        BackButton: {
          show: () => void;
          hide: () => void;
          onClick: (callback: () => void) => void;
          offClick: (callback: () => void) => void;
        };
        themeParams: {
          bg_color?: string;
          text_color?: string;
          hint_color?: string;
          link_color?: string;
          button_color?: string;
          button_text_color?: string;
          secondary_bg_color?: string;
        };
        initDataUnsafe: {
          user?: {
            id: number;
            first_name: string;
            last_name?: string;
            username?: string;
          };
        };
      };
    };
  }
}

interface Step {
  key: string;
  question: string;
  type: 'text' | 'choice' | 'textarea' | 'media';
  options?: string[];
  placeholder?: string;
  mediaNote?: string;
}

const STEPS: Step[] = [
  {
    key: 'position',
    question: "Babywheels do'konimizda qaysi lavozimda ishlamoqchisiz?",
    type: 'choice',
    options: ['Sotuv menejeri', 'Smm mutaxassisi', 'Kassa', 'Operator', 'Volontyor', 'Marketolog'],
  },
  {
    key: 'full_name',
    question: 'Ism sharifingizni yozing:',
    type: 'text',
    placeholder: 'Masalan: Aliyev Ali Valijonovich',
  },
  {
    key: 'phone',
    question: 'Telefon raqamingizni yozing:',
    type: 'text',
    placeholder: '+998 90 123 45 67',
  },
  {
    key: 'address',
    question: 'Doimiy yashash manzilingizni yozing:',
    type: 'text',
    placeholder: "Toshkent sh., Chilonzor tumani...",
  },
  {
    key: 'birth_date',
    question: "O'z tug'ilgan kuningizni yozing:",
    type: 'text',
    placeholder: '01.01.2000',
  },
  {
    key: 'education',
    question: "Ma'lumotingiz:",
    type: 'choice',
    options: ["O'rta", "O'rta maxsus", 'Oliy'],
  },
  {
    key: 'work_experience',
    question: 'Oldin qaysi korxonalarda va qaysi lavozimda ishlagansiz?',
    type: 'textarea',
    placeholder: 'Korxona nomi, lavozim, ishlagan yillar...',
  },
  {
    key: 'marital_status',
    question: 'Oila qurganmisiz?',
    type: 'choice',
    options: ['Ha', "Yo'q"],
  },
  {
    key: 'family_info',
    question: "Oilangiz haqida ma'lumot bering (otangiz, onangiz, farzandlaringiz, yoshlari, ish joylari):",
    type: 'textarea',
    placeholder: "Oilangiz haqida to'liq ma'lumot...",
    mediaNote: "Bot orqali bu savolga ovozli xabar ham yuborishingiz mumkin.",
  },
  {
    key: 'russian_level',
    question: 'Rus tilini qay darajada bilasiz?',
    type: 'choice',
    options: ['Bilmayman', "Boshlang'ich", "O'rta", 'Yuqori', 'Mukammal'],
  },
  {
    key: 'english_level',
    question: 'Ingliz tilini qay darajada bilasiz?',
    type: 'choice',
    options: ['Bilmayman', "Boshlang'ich", "O'rta", 'Yuqori', 'Mukammal'],
  },
  {
    key: 'intro_info',
    question: "O'zingiz, qiziqishlaringiz, kuchli va kuchsiz tomonlaringiz haqida yozing:",
    type: 'textarea',
    placeholder: "O'zingiz haqida 1 daqiqalik ma'lumot...",
    mediaNote: "Bot orqali bu savolga dumaloq video (video note) ham yuborishingiz mumkin.",
  },
  {
    key: 'reference_consent',
    question: "Oxirgi ish joyingizdan siz haqingizda so'rashtirishimizga rozimisiz?",
    type: 'choice',
    options: ['Ha', "Yo'q"],
  },
  {
    key: 'reference_contact',
    question: "Oxirgi ish joyingizdan kim sizga tavsiya xati bera oladi?",
    type: 'textarea',
    placeholder: 'Ismi, ishlash joyi, lavozimi, telefon raqami...',
  },
  {
    key: 'work_duration',
    question: "Bizning do'konda qancha muddat ishlamoqchisiz?",
    type: 'text',
    placeholder: "Masalan: 1 yil, 2 yil, uzoq muddat...",
  },
  {
    key: 'overtime_willing',
    question: "Do'konda ishdan keyin ham qolib ishlash kerak bo'lib qolsa ishlaysizmi?",
    type: 'choice',
    options: ['Ha', "Yo'q", "Ba'zan"],
  },
  {
    key: 'health_issues',
    question: "Sog'lig'ingizda muammo yo'qmi?",
    type: 'text',
    placeholder: "Yo'q / Bor (tushuntiring)",
  },
  {
    key: 'why_late',
    question: 'Nima uchun ayrim odamlar ishga kech kelishadi?',
    type: 'textarea',
    placeholder: "O'z fikringizni yozing...",
  },
  {
    key: 'why_steal',
    question: "Nima uchun ayrim insonlar o'g'irlik qilishadi?",
    type: 'textarea',
    placeholder: "O'z fikringizni yozing...",
  },
  {
    key: 'why_performance_diff',
    question: 'Nima uchun ayrim ishchilar yaxshi ishlashadi, ayrimlari yomon? Bunga sabab nima?',
    type: 'textarea',
    placeholder: "O'z fikringizni yozing...",
  },
  {
    key: 'previous_salary',
    question: 'Oldingi ishxonangizda qancha maoshga ishlagansiz?',
    type: 'text',
    placeholder: "Masalan: 3,000,000 so'm",
  },
  {
    key: 'expected_salary',
    question: 'Bizning ishxonamizda qancha maoshga ishlamoqchisiz?',
    type: 'text',
    placeholder: "Masalan: 5,000,000 so'm",
  },
  {
    key: 'courses',
    question: "Qanday kurslarda o'qigansiz?",
    type: 'textarea',
    placeholder: "Kurs nomi, qachon o'qigansiz...",
  },
];

export default function CandidateForm() {
  const [currentStep, setCurrentStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [inputValue, setInputValue] = useState('');
  const [isComplete, setIsComplete] = useState(false);

  const tg = window.Telegram?.WebApp;

  const handleNext = useCallback(() => {
    const step = STEPS[currentStep];
    const value = step.type === 'choice' ? answers[step.key] : inputValue;

    if (!value?.trim()) return;

    const newAnswers = { ...answers, [step.key]: value };
    setAnswers(newAnswers);
    setInputValue('');

    if (currentStep < STEPS.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      setIsComplete(true);
      if (tg) {
        tg.sendData(JSON.stringify(newAnswers));
      }
    }
  }, [currentStep, answers, inputValue, tg]);

  const handleBack = useCallback(() => {
    if (currentStep > 0) {
      const prevStep = STEPS[currentStep - 1];
      setInputValue(answers[prevStep.key] || '');
      setCurrentStep(currentStep - 1);
    }
  }, [currentStep, answers]);

  useEffect(() => {
    if (tg) {
      tg.ready();
      tg.expand();

      const theme = tg.themeParams;
      if (theme.bg_color) {
        document.documentElement.style.setProperty('--tg-theme-bg-color', theme.bg_color);
      }
      if (theme.text_color) {
        document.documentElement.style.setProperty('--tg-theme-text-color', theme.text_color);
      }
      if (theme.hint_color) {
        document.documentElement.style.setProperty('--tg-theme-hint-color', theme.hint_color);
      }
      if (theme.link_color) {
        document.documentElement.style.setProperty('--tg-theme-link-color', theme.link_color);
      }
      if (theme.button_color) {
        document.documentElement.style.setProperty('--tg-theme-button-color', theme.button_color);
      }
      if (theme.button_text_color) {
        document.documentElement.style.setProperty('--tg-theme-button-text-color', theme.button_text_color);
      }
      if (theme.secondary_bg_color) {
        document.documentElement.style.setProperty('--tg-theme-secondary-bg-color', theme.secondary_bg_color);
      }
    }
  }, [tg]);

  useEffect(() => {
    if (!tg) return;

    if (currentStep > 0) {
      tg.BackButton.show();
      tg.BackButton.onClick(handleBack);
    } else {
      tg.BackButton.hide();
    }

    return () => {
      tg.BackButton.offClick(handleBack);
    };
  }, [tg, currentStep, handleBack]);

  useEffect(() => {
    if (!tg) return;

    const step = STEPS[currentStep];
    const value = step.type === 'choice' ? answers[step.key] : inputValue;

    if (value?.trim()) {
      tg.MainButton.setParams({
        text: currentStep === STEPS.length - 1 ? 'Yuborish' : 'Keyingi',
        is_active: true,
        is_visible: true,
      });
      tg.MainButton.onClick(handleNext);
    } else {
      tg.MainButton.setParams({
        text: currentStep === STEPS.length - 1 ? 'Yuborish' : 'Keyingi',
        is_active: false,
        is_visible: true,
      });
    }

    return () => {
      tg.MainButton.offClick(handleNext);
    };
  }, [tg, currentStep, inputValue, answers, handleNext]);

  if (isComplete) {
    return (
      <div className="app">
        <div className="success-screen">
          <div className="success-icon">✅</div>
          <h2>Ma'lumotlaringiz qabul qilindi!</h2>
          <p>Tez orada xabar beramiz. Rahmat!</p>
        </div>
      </div>
    );
  }

  const step = STEPS[currentStep];
  const progress = ((currentStep + 1) / STEPS.length) * 100;

  return (
    <div className="app">
      <div className="header">
        <h1>Babywheels</h1>
        <p>Ishga ariza topshirish</p>
      </div>

      <div className="progress-bar">
        <div className="progress-bar-fill" style={{ width: `${progress}%` }} />
      </div>

      <div className="step-indicator">
        Savol {currentStep + 1} / {STEPS.length}
      </div>

      <div className="question">
        <h2>{step.question}</h2>

        {step.type === 'choice' && step.options && (
          <div className="options-list">
            {step.options.map((option) => (
              <button
                key={option}
                className={`option-button ${answers[step.key] === option ? 'selected' : ''}`}
                onClick={() => setAnswers({ ...answers, [step.key]: option })}
              >
                {option}
              </button>
            ))}
          </div>
        )}

        {step.type === 'text' && (
          <div className="input-group">
            <input
              type="text"
              className="input-field"
              placeholder={step.placeholder}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              autoFocus
            />
          </div>
        )}

        {step.type === 'textarea' && (
          <div className="input-group">
            <textarea
              className="input-field"
              placeholder={step.placeholder}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              autoFocus
            />
          </div>
        )}

        {step.mediaNote && (
          <div className="media-note">
            <p>{step.mediaNote}</p>
          </div>
        )}
      </div>

      {!tg && (
        <div className="buttons">
          {currentStep > 0 && (
            <button className="btn btn-secondary" onClick={handleBack}>
              Orqaga
            </button>
          )}
          <button
            className="btn btn-primary"
            onClick={handleNext}
            disabled={!(step.type === 'choice' ? answers[step.key] : inputValue)?.trim()}
          >
            {currentStep === STEPS.length - 1 ? 'Yuborish' : 'Keyingi'}
          </button>
        </div>
      )}
    </div>
  );
}
