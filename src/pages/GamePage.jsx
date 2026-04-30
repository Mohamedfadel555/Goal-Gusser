import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { useStore } from '../store/useStore';
import { DIFFICULTY_CONFIG } from '../data/tiers';
import Navbar from '../components/Navbar';
import StarField from '../components/StarField';
import HangmanSVG from '../components/HangmanSVG';
import WordDisplay from '../components/WordDisplay';
import Keyboard from '../components/Keyboard';
import HintBox from '../components/HintBox';
import AttemptsBar from '../components/AttemptsBar';
import StatsPanel from '../components/StatsPanel';
import GameOverlay from '../components/GameOverlay';

const GamePage = () => {
  const { gameState, startNewGame, guessLetter } = useStore();

  useEffect(() => {
    if (gameState.status === 'idle') startNewGame();
  }, []); // eslint-disable-line

  const isPlaying = gameState.status === 'playing';
  const isLost = gameState.status === 'lost';
  const diffConfig = gameState.difficulty ? DIFFICULTY_CONFIG[gameState.difficulty] : null;

  return (
    <div className="min-h-screen bg-pitch-900 relative">
      <StarField />
      <div className="relative z-10">
        <Navbar />
        <main className="max-w-5xl mx-auto px-4 py-6">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-5 items-start">

            {/* Left: Game Board */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
            >
              <div className="card p-5">
                <div className="flex items-center justify-between mb-4">
                  {diffConfig ? (
                    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${diffConfig.colorClass} ${diffConfig.bgClass} ${diffConfig.borderClass}`}>
                      {diffConfig.emoji} {diffConfig.label}
                    </span>
                  ) : <div />}
                  <AttemptsBar wrongCount={gameState.wrong.length} />
                </div>

                <div className="flex justify-center my-2">
                  <HangmanSVG wrongCount={gameState.wrong.length} isLost={isLost} />
                </div>

                <HintBox hints={gameState.hints} wrongCount={gameState.wrong.length} />

                <WordDisplay word={gameState.word} guessed={gameState.guessed} isLost={isLost} />

                <Keyboard
                  guessed={gameState.guessed}
                  wrong={gameState.wrong}
                  word={gameState.word}
                  disabled={!isPlaying}
                  onGuess={guessLetter}
                />

                {!isPlaying && gameState.status !== 'idle' && (
                  <motion.button
                    className="btn-primary mt-5"
                    onClick={startNewGame}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    whileTap={{ scale: 0.97 }}
                  >
                    ⚽ NEXT PLAYER
                  </motion.button>
                )}
              </div>
            </motion.div>

            {/* Right: Stats */}
            <StatsPanel />
          </div>
        </main>
      </div>
      <GameOverlay />
    </div>
  );
};

export default GamePage;
