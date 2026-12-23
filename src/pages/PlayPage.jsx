import React, { useState, useEffect, useRef } from 'react';
import { Chess, DEFAULT_POSITION } from 'chess.js';
import { Chessboard } from 'react-chessboard';
import InteractiveGrid from '../components/InteractiveGrid';
import CustomCursor from '../components/CustomCursor';
import { useNavigate } from 'react-router-dom';

const API_URL = import.meta.env.VITE_API_URL;

const PlayPage = () => {
    const navigate = useNavigate();
    const [fen, setFen] = useState(DEFAULT_POSITION);
    const [selected, setSelected] = useState(null);
    const [isAiThinking, setIsAiThinking] = useState(false);
    const [aiFailed, setAiFailed] = useState(false);
    const aiRequest = useRef(null);

    const game = new Chess(fen);
    const isGameOver = game.isGameOver();
    const gameStatus = game.isCheckmate() ? 'Checkmate!' : game.isDraw() ? 'Draw!' : '';
    const isMovable = (square) => !isGameOver && game.turn() === 'w' && game.get(square)?.color === 'w';

    // The backend sleeps after 15 minutes without visitors. Wake it before the first move.
    useEffect(() => {
        fetch(`${API_URL}/api/`).catch(() => {});
    }, []);

    const makeAiMove = async (currentFen) => {
        const request = new AbortController();
        aiRequest.current = request;
        setIsAiThinking(true);
        setAiFailed(false);

        try {
            // Small delay to make it feel natural
            await new Promise((resolve) => setTimeout(resolve, 500));
            const response = await fetch(`${API_URL}/api/engine/move`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ fen: currentFen }),
                signal: request.signal,
            });

            if (!response.ok) throw new Error('Failed to get AI move');

            const data = await response.json();
            const newGame = new Chess(currentFen);
            newGame.move(data.move);

            // A new game may have started while the AI was thinking
            if (request.signal.aborted) return;
            setFen(newGame.fen());
            setIsAiThinking(false);
        } catch (error) {
            if (request.signal.aborted) return;
            console.error("Error getting AI move:", error);
            setAiFailed(true);
            setIsAiThinking(false);
        }
    };

    const movePiece = (from, to) => {
        if (!isMovable(from)) return false;

        const newGame = new Chess(fen);
        try {
            newGame.move({ from, to, promotion: 'q' });
        } catch {
            return false; // Illegal move
        }

        setFen(newGame.fen());
        setSelected(null);
        if (!newGame.isGameOver()) makeAiMove(newGame.fen());
        return true;
    };

    // Click or tap a piece, then the square to move it to
    const handleSquareClick = ({ square }) => {
        if (selected && movePiece(selected, square)) return;
        setSelected(square !== selected && isMovable(square) ? square : null);
    };

    const resetGame = () => {
        aiRequest.current?.abort();
        setFen(DEFAULT_POSITION);
        setSelected(null);
        setIsAiThinking(false);
        setAiFailed(false);
    };

    return (
        <div className="relative min-h-screen w-full bg-[#0a0a0a] overflow-x-hidden text-white selection:bg-cyan-500 selection:text-black font-sans">
            <CustomCursor />
            <InteractiveGrid />
            <div className="fixed inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(17,24,39,0.5),rgba(0,0,0,0.8))] pointer-events-none z-0"></div>

            <div className="relative z-10 max-w-6xl mx-auto p-8 flex flex-col items-center">
                <header className="mb-8 text-center w-full flex justify-between items-center">
                    <button
                        onClick={() => navigate('/')}
                        className="px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 transition-colors border border-white/10 text-sm font-medium text-slate-300"
                    >
                        Back
                    </button>
                    <h1 className="text-3xl md:text-4xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400">
                        Play vs AI
                    </h1>
                    <div className="w-[80px]"></div> {/* Spacer for centering */}
                </header>

                <div className="bg-white/5 p-8 rounded-2xl border border-white/10 backdrop-blur-md shadow-xl flex flex-col items-center gap-6 w-full max-w-[600px]">
                    <div className="w-full aspect-square">
                        <Chessboard
                            options={{
                                position: fen,
                                canDragPiece: ({ square }) => isMovable(square),
                                onPieceDrop: ({ sourceSquare, targetSquare }) => movePiece(sourceSquare, targetSquare),
                                onSquareClick: handleSquareClick,
                                squareStyles: selected ? { [selected]: { boxShadow: 'inset 0 0 0 4px #06b6d4' } } : {},
                                allowDrawingArrows: false,
                                boardStyle: { borderRadius: '8px', overflow: 'hidden' },
                                lightSquareStyle: { backgroundColor: '#f0d9b5' },
                                darkSquareStyle: { backgroundColor: '#b58863' },
                            }}
                        />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 w-full">
                        <div className="flex items-center gap-3">
                            <div className={`w-3 h-3 rounded-full ${aiFailed ? 'bg-red-400' : isAiThinking ? 'bg-yellow-400 animate-pulse' : 'bg-green-500'}`}></div>
                            <span className="text-slate-300 font-medium">
                                {isGameOver ? "Game Over" : isAiThinking ? "AI is thinking..." : aiFailed ? "The AI did not answer" : "Your Turn"}
                            </span>
                        </div>

                        {aiFailed && (
                            <button
                                onClick={() => makeAiMove(fen)}
                                className="text-cyan-300 font-bold text-sm underline"
                            >
                                Try again
                            </button>
                        )}

                        {gameStatus && (
                            <span className="text-cyan-400 font-bold animate-pulse">
                                {gameStatus}
                            </span>
                        )}

                        <button
                            onClick={resetGame}
                            className="px-4 py-2 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 transition-colors border border-cyan-500/30 text-cyan-300 font-bold text-sm"
                        >
                            New Game
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PlayPage;
