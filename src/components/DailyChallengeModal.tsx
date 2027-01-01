import React, { useState, useEffect, useRef, useMemo } from 'react';
import { UserProfile, Question } from '../types/game';
import {
  getDailySpotlightCountry,
  getDailyChallengeQuestions,
  getDailyResetCountdown,
} from '../services/dailyChallengeService';
import {
  awardGameResults,
  getTodayDateString,
  hasAttemptedDailyQuestToday,
  markDailyQuestAttempted,
} from '../services/userService';
import { getBadgeById } from '../services/badgesData';
import { sounds } from '../services/soundEffects';
import confetti from 'canvas-confetti';
import {
  X,
  CheckCircle2,
  AlertCircle,
  Flame,
  Lock,
  ArrowRight,
  Clock,
  Award,
  Globe,
  Coins,
  Sparkles,
} from 'lucide-react';

interface DailyChallengeModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile;
}

interface EarnedRewardsState {
  xp: number;
  coins: number;
  isWin: boolean;
  streak?: number;
  newBadges: string[];
  newlyUnlockedCountry?: string;
}

export const DailyChallengeModal: React.FC<DailyChallengeModalProps> = ({
  isOpen,
  onClose,
  user,
}) => {
  const todayStr = getTodayDateString();
  const spotlightCountry = useMemo(() => getDailySpotlightCountry(todayStr), [todayStr]);
  const challengeQuestions: Question[] = useMemo(
    () => getDailyChallengeQuestions(spotlightCountry, todayStr, 5),
    [spotlightCountry, todayStr]
  );

  const alreadyAttemptedToday = hasAttemptedDailyQuestToday(user);

  const [hasStarted, setHasStarted] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [score, setScore] = useState<number>(
    alreadyAttemptedToday && typeof user.lastDailyScore === 'number' ? user.lastDailyScore : 0
  );
  const [isFinished, setIsFinished] = useState(alreadyAttemptedToday);
  const [claiming, setClaiming] = useState(false);
  const [earnedRewards, setEarnedRewards] = useState<EarnedRewardsState | null>(null);
  const [resetCountdown, setResetCountdown] = useState<string>(() => getDailyResetCountdown());

  const hasStartedRef = useRef(false);
  const hasSubmittedRef = useRef(false);
  const wasOpenRef = useRef(false);

  // Sync modal state ONLY when opening/closing (never kick an active player out when markDailyQuestAttempted updates user profile)
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      const attempted = hasAttemptedDailyQuestToday(user);
      hasStartedRef.current = false;
      hasSubmittedRef.current = false;
      setHasStarted(false);
      setCurrentIndex(0);
      setSelectedOption(null);
      setEarnedRewards(null);
      setClaiming(false);
      if (attempted) {
        setIsFinished(true);
        setScore(typeof user.lastDailyScore === 'number' ? user.lastDailyScore : 0);
      } else {
        setIsFinished(false);
        setScore(0);
      }
    } else if (!isOpen && wasOpenRef.current) {
      hasStartedRef.current = false;
      setHasStarted(false);
      setSelectedOption(null);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, user]);

  // Keep live score updated in summary view if profile updates while modal is in finished state
  useEffect(() => {
    if (isOpen && isFinished && !hasStartedRef.current && typeof user.lastDailyScore === 'number') {
      setScore(user.lastDailyScore);
    }
  }, [isOpen, isFinished, user.lastDailyScore]);

  // Live UTC countdown timer to tomorrow's challenge when completed
  useEffect(() => {
    if (!isOpen || !isFinished) return;
    setResetCountdown(getDailyResetCountdown());
    const id = window.setInterval(() => {
      setResetCountdown(getDailyResetCountdown());
    }, 1000);
    return () => window.clearInterval(id);
  }, [isOpen, isFinished]);

  if (!isOpen) return null;

  const currentQ = challengeQuestions[currentIndex] || challengeQuestions[0];
  const totalQuestions = challengeQuestions.length;
  const isLastQuestion = currentIndex + 1 >= totalQuestions;
  const progressPercent = totalQuestions > 0 ? Math.round(((currentIndex + (selectedOption !== null ? 1 : 0)) / totalQuestions) * 100) : 0;

  const handleStartQuest = async () => {
    if (hasAttemptedDailyQuestToday(user)) {
      setIsFinished(true);
      return;
    }
    sounds.playPop();
    hasStartedRef.current = true;
    hasSubmittedRef.current = false;
    setHasStarted(true);
    setIsFinished(false);
    setCurrentIndex(0);
    setScore(0);
    setSelectedOption(null);
    setEarnedRewards(null);
    // Lock attempt immediately so only 1 attempt per day is possible (lastDailyChallengeDate is only set on completion)
    await markDailyQuestAttempted(user.uid, 0);
  };

  const handleFinishQuest = async (finalScore: number) => {
    if (hasSubmittedRef.current) return;
    hasSubmittedRef.current = true;
    setClaiming(true);

    const isWin = finalScore >= 3;
    const xpReward = isWin ? 300 : Math.max(50, finalScore * 60);
    const coinsReward = isWin ? 50 : Math.max(10, finalScore * 10);

    setEarnedRewards({
      xp: xpReward,
      coins: coinsReward,
      isWin,
      newBadges: [],
    });

    if (isWin) {
      sounds.playVictory();
      try {
        confetti({ particleCount: 80, spread: 60 });
      } catch {
        // ignore
      }
    } else {
      sounds.playPop();
    }

    try {
      const result = await awardGameResults(
        user.uid,
        isWin,
        xpReward,
        coinsReward,
        spotlightCountry.code,
        'Daily Cultural Guide',
        spotlightCountry.flag,
        { isDailyQuest: true, dailyScore: finalScore }
      );

      setEarnedRewards({
        xp: xpReward,
        coins: coinsReward,
        isWin,
        streak: result.dailyStreak,
        newBadges: result.newBadges || [],
        newlyUnlockedCountry: result.newlyUnlockedCountry,
      });
    } catch (error) {
      console.warn('Could not save daily challenge rewards:', error);
    } finally {
      setClaiming(false);
    }
  };

  const handleSelect = (option: string) => {
    if (selectedOption !== null || !currentQ) return;
    setSelectedOption(option);

    const isCorrect = option === currentQ.correctAnswer;
    const nextScore = isCorrect ? score + 1 : score;

    if (isCorrect) {
      sounds.playCorrect();
      setScore(nextScore);
    } else {
      sounds.playWrong();
    }

    // Persist rewards immediately once the final question is answered so closing mid-explanation never loses XP
    if (isLastQuestion) {
      void handleFinishQuest(nextScore);
    }
  };

  const handleAdvance = () => {
    if (selectedOption === null) return;
    sounds.playPop();
    if (!isLastQuestion) {
      setCurrentIndex((i) => i + 1);
      setSelectedOption(null);
    } else {
      setIsFinished(true);
      if (!hasSubmittedRef.current) {
        void handleFinishQuest(score);
      }
    }
  };

  const displayScore = typeof score === 'number' ? score : user.lastDailyScore ?? 0;
  const hasRecordedScore = hasStarted || typeof user.lastDailyScore === 'number';
  const isVictory = earnedRewards ? earnedRewards.isWin : displayScore >= 3;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/85 backdrop-blur-md animate-fade-in overflow-y-auto">
      <div className="relative w-full max-w-md sm:max-w-lg bg-[#0E1526] border border-amber-500/30 rounded-3xl p-6 sm:p-8 shadow-2xl text-slate-100 my-auto">
        {/* Close Button */}
        <button
          onClick={() => {
            sounds.playPop();
            onClose();
          }}
          aria-label="Close Daily Challenge"
          className="absolute top-4 right-4 sm:top-5 sm:right-5 p-2 text-slate-400 hover:text-white rounded-full hover:bg-slate-800/80 cursor-pointer transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="text-center mb-5 sm:mb-6">
          <div className="inline-flex items-center gap-1.5 bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[10px] sm:text-xs font-black uppercase tracking-wider px-3 py-1 rounded-full mb-2.5">
            <Flame className="w-3.5 h-3.5 fill-amber-400" />
            <span>DAILY EXPEDITION • {todayStr}</span>
          </div>
          <div className="text-5xl sm:text-6xl mb-1.5">{spotlightCountry.flag}</div>
          <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            Today: {spotlightCountry.name}
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            {totalQuestions} cultural questions about {spotlightCountry.name} • Up to{' '}
            <span className="text-amber-400 font-bold">+300 XP &amp; 50 🪙</span>
          </p>
        </div>

        {/* State 1: Completed / Already Attempted Today */}
        {isFinished ? (
          <div className="text-center py-3 sm:py-4 space-y-4">
            <div className="w-16 h-16 sm:w-20 sm:h-20 mx-auto rounded-3xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center text-3xl sm:text-4xl">
              {isVictory ? '🏆' : '🎯'}
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[11px] sm:text-xs font-extrabold mb-2">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>DAILY QUEST COMPLETED TODAY</span>
              </div>
              <h3 className="text-lg sm:text-xl font-black text-white">
                {earnedRewards
                  ? earnedRewards.isWin
                    ? 'Quest Victory!'
                    : 'Quest Attempt Finished!'
                  : "Today's Expedition Completed"}
              </h3>
              <p className="text-xs sm:text-sm text-slate-400 mt-1.5 leading-relaxed">
                {hasRecordedScore
                  ? `You scored ${displayScore} / ${totalQuestions} correct answers.`
                  : 'You have already completed your daily quest attempt for today.'}{' '}
                {earnedRewards
                  ? `+${earnedRewards.xp} XP and +${earnedRewards.coins} Coins have been added to your profile!`
                  : 'Each explorer gets one attempt per day. Come back tomorrow for a brand-new country!'}
              </p>
            </div>

            {/* Reward & Streak Summary */}
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-[#0B0F19] border border-slate-800 rounded-2xl p-3">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Score</span>
                <span className="text-base sm:text-lg font-black text-white font-mono">
                  {displayScore}/{totalQuestions}
                </span>
              </div>
              <div className="bg-[#0B0F19] border border-slate-800 rounded-2xl p-3">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Streak</span>
                <span className="text-base sm:text-lg font-black text-amber-400 font-mono flex items-center justify-center gap-1">
                  <Flame className="w-3.5 h-3.5 fill-amber-400" />
                  {earnedRewards?.streak ?? user.dailyStreak ?? 1}
                </span>
              </div>
              <div className="bg-[#0B0F19] border border-slate-800 rounded-2xl p-3">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Reward</span>
                <span className="text-sm sm:text-base font-black text-emerald-400 font-mono">
                  +{earnedRewards ? earnedRewards.xp : isVictory ? 300 : Math.max(50, displayScore * 60)}
                </span>
              </div>
            </div>

            {/* Newly unlocked country stamp or badges */}
            {earnedRewards && (earnedRewards.newlyUnlockedCountry || earnedRewards.newBadges.length > 0) && (
              <div className="bg-[#0B0F19] border border-cyan-500/30 rounded-2xl p-3.5 space-y-2 text-left text-xs">
                {earnedRewards.newlyUnlockedCountry && (
                  <div className="flex items-center gap-2 text-cyan-300 font-bold">
                    <Globe className="w-4 h-4 shrink-0" />
                    <span>
                      New Passport Stamp Unlocked: {spotlightCountry.flag} {spotlightCountry.name}!
                    </span>
                  </div>
                )}
                {earnedRewards.newBadges.map((bId) => {
                  const badge = getBadgeById(bId);
                  if (!badge) return null;
                  return (
                    <div key={bId} className="flex items-center gap-2 text-amber-300 font-bold">
                      <Award className="w-4 h-4 shrink-0" />
                      <span>
                        Badge Unlocked: {badge.icon} {badge.title} (+{badge.xpReward} XP)
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Next Reset Countdown */}
            <div className="flex items-center justify-center gap-2 text-xs text-slate-400 bg-[#0B0F19]/80 border border-slate-800 rounded-2xl py-2.5 px-4">
              <Clock className="w-3.5 h-3.5 text-cyan-400" />
              <span>Next destination unlocks in</span>
              <span className="font-mono font-bold text-cyan-300">{resetCountdown}</span>
              <span className="text-[10px] text-slate-500">(UTC)</span>
            </div>

            <button
              disabled
              className="w-full py-3 rounded-2xl bg-slate-900 border border-slate-800 text-slate-500 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-not-allowed"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Completed Today (1 Attempt / Day)</span>
            </button>

            <button
              onClick={() => {
                sounds.playPop();
                onClose();
              }}
              disabled={claiming}
              className="w-full py-3.5 rounded-2xl bg-amber-500 text-slate-950 font-black text-xs sm:text-sm cursor-pointer hover:bg-amber-400 transition-colors disabled:opacity-60"
            >
              {claiming ? 'Saving Rewards...' : 'Done & Return'}
            </button>
          </div>
        ) : !hasStarted ? (
          /* State 2: Ready to Start (Pre-check passed) */
          <div className="text-center py-3 sm:py-4 space-y-5">
            <div className="bg-[#0B0F19] border border-slate-800 rounded-2xl p-4 sm:p-5 text-xs sm:text-sm text-slate-300 space-y-2.5 text-left">
              <p className="font-bold text-white flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span>Daily Quest Rules:</span>
              </p>
              <ul className="list-disc list-inside space-y-1.5 text-slate-400">
                <li>
                  All {totalQuestions} questions are exclusively about{' '}
                  <span className="text-white font-bold">{spotlightCountry.name}</span>.
                </li>
                <li>
                  You have <span className="text-amber-400 font-bold">1 attempt per day</span> (resets at 00:00 UTC).
                </li>
                <li>
                  Score <span className="text-emerald-400 font-bold">3/{totalQuestions} or higher</span> for a Daily Victory (+300 XP &amp; +50{' '}
                  <Coins className="w-3.5 h-3.5 inline text-amber-400 -mt-0.5" />).
                </li>
                <li>Complete quests on consecutive days to unlock the Daily Pioneer badge.</li>
              </ul>
            </div>
            <button
              onClick={handleStartQuest}
              disabled={alreadyAttemptedToday}
              className="w-full py-3.5 sm:py-4 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 disabled:opacity-50 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 cursor-pointer transition-all"
            >
              <span>Start Daily Quest</span>
              <ArrowRight className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>
        ) : (
          /* State 3: Active Question Step */
          <div className="space-y-4 sm:space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs sm:text-sm text-slate-400 font-bold">
                <div className="flex items-center gap-2">
                  <span>
                    Question {currentIndex + 1} of {totalQuestions}
                  </span>
                  {currentQ.subCategory && (
                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-cyan-500/10 border border-cyan-500/25 text-cyan-300">
                      {currentQ.subCategory}
                    </span>
                  )}
                </div>
                <span className="text-amber-400 font-mono font-bold">Score: {score}</span>
              </div>
              <div className="w-full h-1.5 bg-[#0B0F19] rounded-full overflow-hidden border border-slate-800">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            <div className="bg-[#0B0F19] border border-slate-800 rounded-2xl p-4 sm:p-5 text-center space-y-3">
              {currentQ.imageUrl && (
                <div className="flex justify-center">
                  <img
                    src={currentQ.imageUrl}
                    alt={`${spotlightCountry.name} visual clue`}
                    className="max-h-36 w-auto rounded-xl border border-slate-700 object-contain"
                  />
                </div>
              )}
              <p className="text-sm sm:text-base font-bold text-white leading-relaxed">
                {currentQ.prompt}
              </p>
            </div>

            <div className="space-y-2.5">
              {currentQ.options.map((opt) => {
                const isSelected = selectedOption === opt;
                const isCorrect = opt === currentQ.correctAnswer;
                let btnClass =
                  'bg-[#0B0F19] border-slate-800 text-slate-200 hover:border-amber-400/60 hover:bg-[#111827]';

                if (selectedOption !== null) {
                  if (isCorrect) {
                    btnClass = 'bg-emerald-600/90 border-emerald-400 text-white font-bold';
                  } else if (isSelected && !isCorrect) {
                    btnClass = 'bg-rose-600/90 border-rose-400 text-white font-bold';
                  } else {
                    btnClass = 'bg-slate-900/40 border-slate-800/60 text-slate-600';
                  }
                }

                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={selectedOption !== null}
                    onClick={() => handleSelect(opt)}
                    className={`w-full p-3.5 sm:p-4 rounded-xl border text-xs sm:text-sm font-semibold text-left transition-all active:scale-98 flex items-center justify-between cursor-pointer disabled:cursor-default ${btnClass}`}
                  >
                    <span>{opt}</span>
                    {selectedOption !== null && isCorrect && (
                      <CheckCircle2 className="w-4 h-4 text-white shrink-0 ml-2" />
                    )}
                    {selectedOption !== null && isSelected && !isCorrect && (
                      <AlertCircle className="w-4 h-4 text-white shrink-0 ml-2" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Explanation & Next Button after answer */}
            {selectedOption !== null && (
              <div className="space-y-3 pt-1 animate-fade-in">
                {currentQ.explanation && (
                  <div
                    className={`p-3.5 rounded-2xl border text-xs sm:text-sm leading-relaxed ${
                      selectedOption === currentQ.correctAnswer
                        ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                        : 'bg-rose-950/40 border-rose-500/40 text-rose-200'
                    }`}
                  >
                    <span className="font-black block mb-0.5">
                      {selectedOption === currentQ.correctAnswer ? 'Correct!' : `Answer: ${currentQ.correctAnswer}`}
                    </span>
                    <span className="opacity-95">{currentQ.explanation}</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleAdvance}
                  disabled={isLastQuestion && claiming}
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 cursor-pointer transition-all disabled:opacity-60"
                >
                  <span>
                    {isLastQuestion
                      ? claiming
                        ? 'Saving Rewards...'
                        : 'See Daily Results'
                      : 'Next Question'}
                  </span>
                  <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
