import { Award, BookOpen, CheckCircle2, Clock, GraduationCap, Play, Plus, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatMoney } from '../../lib/i18n';
import type { LearnCourse, LearnEnrollment } from '../../types/globalPlatform';
import type { CurrencyCode, LanguageCode, MarketplaceUser } from '../../types/marketplace';

interface FinditLearnPortalProps {
  user: MarketplaceUser | null;
  authToken: string | null;
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  onOpenAuth: () => void;
  onNotify: (msg: string) => void;
}

const ACADEMIES = [
  { id: 'all', label: 'All Academies' },
  { id: 'programming', label: 'Programming' },
  { id: 'engineering', label: 'Architecture & Engineering' },
  { id: 'business', label: 'Business & Trade' },
  { id: 'ai', label: 'Applied AI' },
  { id: 'languages', label: 'Languages' },
  { id: 'tutorials', label: 'Tutorials & E-Books' },
];

interface ParsedLesson {
  id: string;
  title: string;
  durationMin: number;
  summary: string;
}

export function FinditLearnPortal({
  user,
  authToken,
  language,
  currency,
  rates,
  onOpenAuth,
  onNotify,
}: FinditLearnPortalProps) {
  const isAm = language === 'am';
  const [academy, setAcademy] = useState('all');
  const [courses, setCourses] = useState<LearnCourse[]>([]);
  const [enrollments, setEnrollments] = useState<LearnEnrollment[]>([]);
  const [activeCourse, setActiveCourse] = useState<LearnCourse | null>(null);
  const [showPublish, setShowPublish] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newAcademy, setNewAcademy] = useState('programming');
  const [newLevel, setNewLevel] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Beginner');
  const [newPrice, setNewPrice] = useState('0');
  const [newHours, setNewHours] = useState('4');
  const [newDesc, setNewDesc] = useState('');
  const [newLesson1, setNewLesson1] = useState('');
  const [newLesson2, setNewLesson2] = useState('');

  async function loadCourses() {
    const params = academy !== 'all' ? `?academy=${encodeURIComponent(academy)}` : '';
    const res = await fetch(`/api/global/courses${params}`, {
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
    });
    if (res.ok) {
      const d = await res.json();
      setCourses(d.courses || []);
      setEnrollments(d.enrollments || []);
    }
  }

  useEffect(() => {
    loadCourses();
  }, [academy, authToken]);

  function getEnrollment(courseId: number): LearnEnrollment | undefined {
    return enrollments.find((e) => e.course_id === courseId);
  }

  function parseLessons(raw: string): ParsedLesson[] {
    try {
      const p = JSON.parse(raw);
      return Array.isArray(p) ? p : [];
    } catch {
      return [];
    }
  }

  async function handleEnroll(course: LearnCourse) {
    if (!authToken) {
      onOpenAuth();
      return;
    }
    const res = await fetch(`/api/global/courses/${course.id}/enroll`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (res.ok) {
      onNotify(`Enrolled in "${course.title}".`);
      setActiveCourse(course);
      loadCourses();
    }
  }

  async function handleToggleLesson(course: LearnCourse, lessonId: string) {
    if (!authToken) {
      onOpenAuth();
      return;
    }
    const enr = getEnrollment(course.id);
    let done: string[] = [];
    try {
      done = JSON.parse(enr?.completed_lessons_json || '[]');
    } catch {
      done = [];
    }
    const next = done.includes(lessonId) ? done.filter((x) => x !== lessonId) : [...done, lessonId];
    const res = await fetch(`/api/global/courses/${course.id}/progress`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ completedLessons: next }),
    });
    if (res.ok) {
      const d = await res.json();
      if (d.enrollment?.certificate_code && !enr?.certificate_code) {
        onNotify(`Course completed! Certificate unlocked: ${d.enrollment.certificate_code}`);
      }
      loadCourses();
    }
  }

  async function handlePublishCourse(e: React.FormEvent) {
    e.preventDefault();
    if (!authToken) {
      onOpenAuth();
      return;
    }
    const lessons: ParsedLesson[] = [
      { id: 'c1', title: newLesson1 || 'Module 1: Core Concepts', durationMin: 30, summary: newDesc.slice(0, 140) },
      ...(newLesson2
        ? [{ id: 'c2', title: newLesson2, durationMin: 35, summary: 'Applied workshop and review.' }]
        : []),
    ];
    const res = await fetch('/api/global/courses', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        title: newTitle,
        academy: newAcademy,
        level: newLevel,
        price_etb: Number(newPrice) || 0,
        duration_hours: Number(newHours) || 4,
        description: newDesc,
        lessons,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify(d.error || 'Could not publish course.');
      return;
    }
    onNotify('Course published to FINDIT LEARN.');
    setShowPublish(false);
    setNewTitle('');
    setNewDesc('');
    loadCourses();
  }

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="bg-[#0F291E] dark:bg-[#0B1711] text-[#FAF8F3] rounded-3xl p-6 sm:p-8 border border-[#C59B38]/35 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-[#E2BC5B]">
            <GraduationCap className="w-4 h-4" />
            <span>DIVISION D · FINDIT LEARN &amp; ACADEMIES</span>
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-bold">
            {isAm ? 'ፋይንድኢት የትምህርት እና የክህሎት አካዳሚ' : 'Skills, Engineering, AI & Business Academies'}
          </h1>
          <p className="text-xs sm:text-sm text-[#D1DDD6]">
            Enroll in practical free or paid courses, track lesson progress, earn verifiable completion certificates, or publish courses as an Instructor.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowPublish((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#C59B38] hover:bg-[#D4AA46] text-[#0C120F] text-xs font-bold self-start"
        >
          <Plus className="w-4 h-4" />
          <span>{showPublish ? 'Close Instructor Form' : 'Instructor Course Studio'}</span>
        </button>
      </div>

      {showPublish && (
        <form
          onSubmit={handlePublishCourse}
          className="bg-white dark:bg-[#131B17] border border-[#C59B38]/50 rounded-2xl p-6 space-y-4"
        >
          <h2 className="font-display text-lg font-bold">Publish a New Course or E-Book Guide</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Course Title"
              className="md:col-span-2 px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            />
            <select
              value={newAcademy}
              onChange={(e) => setNewAcademy(e.target.value)}
              className="px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            >
              {ACADEMIES.filter((a) => a.id !== 'all').map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={newLevel}
              onChange={(e) => setNewLevel(e.target.value as any)}
              className="px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            >
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>
            <input
              type="number"
              min={0}
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
              placeholder="Price ETB (0 = Free)"
              className="px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            />
            <input
              type="number"
              min={1}
              value={newHours}
              onChange={(e) => setNewHours(e.target.value)}
              placeholder="Total Hours"
              className="px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              value={newLesson1}
              onChange={(e) => setNewLesson1(e.target.value)}
              placeholder="Lesson 1 Title"
              className="px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            />
            <input
              value={newLesson2}
              onChange={(e) => setNewLesson2(e.target.value)}
              placeholder="Lesson 2 Title"
              className="px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            />
          </div>
          <textarea
            required
            rows={3}
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="Course syllabus overview (min 15 chars)..."
            className="w-full px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-xs font-bold"
          >
            Publish Course
          </button>
        </form>
      )}

      {/* Academy Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {ACADEMIES.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => setAcademy(a.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              academy === a.id
                ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F]'
                : 'bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] text-[#4D5550] dark:text-[#A3B1A8]'
            }`}
          >
            {a.label}
          </button>
        ))}
      </div>

      {/* Active Course Player Drawer */}
      {activeCourse && (
        <div className="bg-white dark:bg-[#131B17] border-2 border-[#C59B38] rounded-2xl p-6 space-y-5 shadow-md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#EFEAE0] dark:border-[#223028] pb-4">
            <div>
              <span className="text-[11px] font-mono uppercase text-[#9E7823] dark:text-[#E2BC5B]">
                Course Classroom · {activeCourse.instructor_name}
              </span>
              <h2 className="font-display text-xl font-bold">{activeCourse.title}</h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveCourse(null)}
              className="px-3 py-1.5 rounded-lg bg-[#EFEAE0] dark:bg-[#1F2D26] text-xs font-semibold self-start"
            >
              Close Classroom
            </button>
          </div>

          {(() => {
            const enr = getEnrollment(activeCourse.id);
            const lessons = parseLessons(activeCourse.lessons_json);
            let doneIds: string[] = [];
            try {
              doneIds = JSON.parse(enr?.completed_lessons_json || '[]');
            } catch {
              doneIds = [];
            }
            const pct = enr?.progress_pct || 0;
            return (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span>Completion Progress</span>
                    <span className="font-bold text-[#0F291E] dark:text-[#E2BC5B]">{pct}%</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[#EFEAE0] dark:bg-[#1F2D26] overflow-hidden">
                    <div
                      className="h-full bg-[#C59B38] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {enr?.certificate_code && (
                  <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5">
                      <Award className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <div>
                        <p className="font-bold">FINDIT LEARN Verified Certificate Earned</p>
                        <p className="font-mono text-[11px]">
                          Issued to {user?.name} · Verification ID: {enr.certificate_code}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-2.5">
                  {lessons.map((les, idx) => {
                    const isDone = doneIds.includes(les.id);
                    return (
                      <div
                        key={les.id}
                        className="p-4 rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#E3DDD0] dark:border-[#24342C] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <p className="text-sm font-bold flex items-center gap-2">
                            <span className="font-mono text-xs text-[#9E7823] dark:text-[#E2BC5B]">
                              0{idx + 1}
                            </span>
                            <span>{les.title}</span>
                          </p>
                          <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD]">{les.summary}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleLesson(activeCourse, les.id)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 ${
                            isDone
                              ? 'bg-emerald-600 text-white'
                              : 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F]'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{isDone ? 'Completed' : 'Mark Complete'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* Courses Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {courses.map((course) => {
          const enr = getEnrollment(course.id);
          const lessons = parseLessons(course.lessons_json);
          return (
            <div
              key={course.id}
              className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-[#C59B38] transition-colors"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="uppercase font-bold text-[#9E7823] dark:text-[#E2BC5B]">
                    {course.academy} · {course.level}
                  </span>
                  <span className="flex items-center gap-1 text-[#5A635D]">
                    <Clock className="w-3 h-3" />
                    {course.duration_hours}h
                  </span>
                </div>
                <h3 className="font-display text-lg font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                  {isAm && course.title_am ? course.title_am : course.title}
                </h3>
                <p className="text-xs text-[#5A635D] dark:text-[#9AA79E]">
                  Instructor: <span className="font-semibold">{course.instructor_name}</span>
                </p>
                <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD] line-clamp-3">
                  {course.description}
                </p>
              </div>

              <div className="pt-3 border-t border-[#EFEAE0] dark:border-[#1E2B24] flex items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-sm font-bold text-[#0F291E] dark:text-[#E2BC5B] tabular-nums">
                    {course.price_etb === 0 ? 'FREE' : formatMoney(course.price_etb, currency, rates)}
                  </p>
                  <p className="text-[11px] text-[#5A635D] flex items-center gap-1">
                    <BookOpen className="w-3 h-3" />
                    {lessons.length} lessons · <Users className="w-3 h-3 ml-1" />
                    {course.enrollments_count || 0}
                  </p>
                </div>

                {enr ? (
                  <button
                    type="button"
                    onClick={() => setActiveCourse(course)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-xs font-bold"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Resume ({enr.progress_pct}%)</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleEnroll(course)}
                    className="px-4 py-2 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-xs font-bold"
                  >
                    Enroll Free
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
