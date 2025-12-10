'use client'

import { useState, useEffect, useRef } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Menu, X, RotateCcw, Home } from 'lucide-react'

const AGENT_ID = '6939ca0b918f0918e0026429'

interface GameRecord {
  id: string
  game: string
  result: 'win' | 'loss' | 'draw'
  score: number
  timestamp: number
}

interface GameState {
  tictacToe: string[]
  memory: { id: number; value: string; flipped: boolean }[]
  numberGuess: { target: number; guess: number | null; attempts: number; gameOver: boolean }
}

export default function ArcadeGameHub() {
  const [currentGame, setCurrentGame] = useState<string | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [gameHistory, setGameHistory] = useState<GameRecord[]>([])
  const [agentResponse, setAgentResponse] = useState('')
  const [agentLoading, setAgentLoading] = useState(false)

  const [gameState, setGameState] = useState<GameState>({
    tictacToe: Array(9).fill(''),
    memory: initializeMemory(),
    numberGuess: { target: Math.floor(Math.random() * 100) + 1, guess: null, attempts: 0, gameOver: false }
  })

  const [playerSymbol, setPlayerSymbol] = useState('X')
  const [currentTurn, setCurrentTurn] = useState('X')
  const messageRef = useRef<HTMLDivElement>(null)

  // Load game history from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('arcadeHistory')
    if (saved) {
      setGameHistory(JSON.parse(saved))
    }
  }, [])

  // Scroll to latest message
  useEffect(() => {
    if (messageRef.current) {
      messageRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [agentResponse])

  function initializeMemory() {
    const cards = ['🎮', '🕹️', '🎯', '🏆', '⭐', '🎲', '🎪', '🎨']
    const shuffled = [...cards, ...cards].sort(() => Math.random() - 0.5)
    return shuffled.map((value, id) => ({ id, value, flipped: false }))
  }

  async function callGameAgent(prompt: string) {
    setAgentLoading(true)
    try {
      const res = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: prompt,
          agent_id: AGENT_ID,
          user_id: 'arcade-player'
        })
      })

      const data = await res.json()
      const response = data.response?.result
        ?? data.response?.move
        ?? data.response?.hint
        ?? (typeof data.response === 'string' ? data.response : null)
        ?? data.raw_response
        ?? 'AI is thinking...'

      setAgentResponse(String(response))
    } catch (error) {
      setAgentResponse('Unable to reach game assistant')
    } finally {
      setAgentLoading(false)
    }
  }

  // TIC-TAC-TOE GAME
  function handleTicTacToePlacement(index: number) {
    if (gameState.tictacToe[index] !== '' || checkWinner(gameState.tictacToe)) return

    const newBoard = [...gameState.tictacToe]
    newBoard[index] = playerSymbol
    setGameState(prev => ({ ...prev, tictacToe: newBoard }))
    setCurrentTurn(playerSymbol === 'X' ? 'O' : 'X')
  }

  async function handleAIMove() {
    const board = gameState.tictacToe.join('')
    const boardState = `Current board:\n${visualizeTicTacToe(gameState.tictacToe)}\nPlayer is ${playerSymbol}, AI is ${playerSymbol === 'X' ? 'O' : 'X'}`

    const prompt = `Analyze this Tic-Tac-Toe game state and provide your next move.\n${boardState}\nReturn ONLY the position (0-8) where you should place your next piece. Be strategic but not unbeatable.`

    await callGameAgent(prompt)
  }

  async function getTicTacToeHint() {
    const boardState = `Current board:\n${visualizeTicTacToe(gameState.tictacToe)}\nYou are ${playerSymbol}`
    const prompt = `Provide a strategic hint for my next move in Tic-Tac-Toe. Don't solve the game for me, just suggest what to consider.\n${boardState}`
    await callGameAgent(prompt)
  }

  function visualizeTicTacToe(board: string[]) {
    return `
 ${board[0] || '1'} | ${board[1] || '2'} | ${board[2] || '3'}
-----------
 ${board[3] || '4'} | ${board[4] || '5'} | ${board[5] || '6'}
-----------
 ${board[6] || '7'} | ${board[7] || '8'} | ${board[8] || '9'}
    `
  }

  function checkWinner(board: string[]): string | null {
    const lines = [
      [0, 1, 2], [3, 4, 5], [6, 7, 8],
      [0, 3, 6], [1, 4, 7], [2, 5, 8],
      [0, 4, 8], [2, 4, 6]
    ]
    for (let line of lines) {
      if (board[line[0]] && board[line[0]] === board[line[1]] && board[line[1]] === board[line[2]]) {
        return board[line[0]]
      }
    }
    return null
  }

  function restartTicTacToe() {
    setGameState(prev => ({ ...prev, tictacToe: Array(9).fill('') }))
    setCurrentTurn('X')
    setAgentResponse('')
  }

  // MEMORY MATCH GAME
  function handleMemoryFlip(index: number) {
    if (gameState.memory[index].flipped) return

    const newMemory = [...gameState.memory]
    newMemory[index].flipped = true
    setGameState(prev => ({ ...prev, memory: newMemory }))

    const flipped = newMemory.filter(card => card.flipped)
    if (flipped.length === 2) {
      setTimeout(() => {
        if (flipped[0].value === flipped[1].value) {
          setAgentResponse('Great match! Keep going!')
        } else {
          newMemory[flipped[0].id].flipped = false
          newMemory[flipped[1].id].flipped = false
          setGameState(prev => ({ ...prev, memory: newMemory }))
          setAgentResponse('No match, try again!')
        }
      }, 1000)
    }
  }

  function getMemoryScore() {
    return gameState.memory.filter(card => card.value === '🎮' || card.value === '🕹️').length
  }

  function restartMemory() {
    setGameState(prev => ({ ...prev, memory: initializeMemory() }))
    setAgentResponse('')
  }

  // NUMBER GUESSING GAME
  async function handleNumberGuess(guessValue: number) {
    if (gameState.numberGuess.gameOver) return

    const { target, attempts } = gameState.numberGuess
    const newAttempts = attempts + 1

    let feedback = ''
    if (guessValue === target) {
      feedback = `Correct! You won in ${newAttempts} attempts!`
      saveGameRecord('Number Guessing', 'win', 100 - newAttempts * 5)
      setGameState(prev => ({
        ...prev,
        numberGuess: { ...prev.numberGuess, guess: guessValue, attempts: newAttempts, gameOver: true }
      }))
    } else if (guessValue < target) {
      feedback = `Too low! You have ${10 - newAttempts} attempts left.`
    } else {
      feedback = `Too high! You have ${10 - newAttempts} attempts left.`
    }

    if (newAttempts >= 10 && guessValue !== target) {
      feedback = `Game Over! The number was ${target}.`
      saveGameRecord('Number Guessing', 'loss', 0)
      setGameState(prev => ({
        ...prev,
        numberGuess: { ...prev.numberGuess, guess: guessValue, attempts: newAttempts, gameOver: true }
      }))
    } else if (guessValue !== target) {
      setGameState(prev => ({
        ...prev,
        numberGuess: { ...prev.numberGuess, guess: guessValue, attempts: newAttempts }
      }))
    }

    setAgentResponse(feedback)
  }

  function saveGameRecord(game: string, result: 'win' | 'loss' | 'draw', score: number) {
    const newRecord: GameRecord = {
      id: Date.now().toString(),
      game,
      result,
      score,
      timestamp: Date.now()
    }
    const updated = [...gameHistory, newRecord]
    setGameHistory(updated)
    localStorage.setItem('arcadeHistory', JSON.stringify(updated))
  }

  function restartNumberGuess() {
    setGameState(prev => ({
      ...prev,
      numberGuess: { target: Math.floor(Math.random() * 100) + 1, guess: null, attempts: 0, gameOver: false }
    }))
    setAgentResponse('')
  }

  // GAME COMPONENTS
  function GameSelection() {
    const games = [
      { id: 'tictactoe', name: 'Tic-Tac-Toe', icon: '⭐', desc: 'Challenge the AI' },
      { id: 'memory', name: 'Memory Match', icon: '🧠', desc: 'Find all pairs' },
      { id: 'number', name: 'Number Guess', icon: '🎲', desc: '1-100 challenge' }
    ]

    return (
      <div className="min-h-screen" style={{ backgroundColor: '#1a1a2e' }}>
        <header className="border-b" style={{ borderColor: '#00fff5', backgroundColor: '#16213e' }}>
          <div className="max-w-7xl mx-auto px-4 py-6 flex justify-between items-center">
            <div className="flex items-center gap-2">
              <div className="text-2xl">🎮</div>
              <h1 className="text-3xl font-bold" style={{ color: '#00fff5' }}>ARCADE HUB</h1>
            </div>
            <div className="flex items-center gap-4">
              <div className="px-4 py-2 rounded" style={{ backgroundColor: '#0f3460', borderLeft: '3px solid #ff00ff' }}>
                <p className="text-sm" style={{ color: '#00fff5' }}>Games: {gameHistory.length}</p>
              </div>
              <button onClick={() => setSidebarOpen(!sidebarOpen)}>
                {sidebarOpen ? <X size={24} style={{ color: '#00fff5' }} /> : <Menu size={24} style={{ color: '#00fff5' }} />}
              </button>
            </div>
          </div>
        </header>

        <main className="max-w-7xl mx-auto px-4 py-12">
          <h2 className="text-2xl font-bold mb-8 text-center" style={{ color: '#ffff00' }}>Select a Game</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {games.map(game => (
              <button
                key={game.id}
                onClick={() => setCurrentGame(game.id)}
                className="group relative overflow-hidden rounded-lg p-8 text-center transition-all duration-300 border-2 hover:shadow-lg"
                style={{
                  backgroundColor: '#0f3460',
                  borderColor: '#ff00ff',
                  boxShadow: 'inset 0 0 20px rgba(0, 255, 245, 0.1)'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.boxShadow = '0 0 30px rgba(0, 255, 245, 0.5), inset 0 0 20px rgba(0, 255, 245, 0.1)'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.boxShadow = 'inset 0 0 20px rgba(0, 255, 245, 0.1)'
                }}
              >
                <div className="text-5xl mb-4">{game.icon}</div>
                <h3 className="text-xl font-bold mb-2" style={{ color: '#00fff5' }}>{game.name}</h3>
                <p className="text-sm mb-4" style={{ color: '#b0b0b0' }}>{game.desc}</p>
                <button
                  className="px-6 py-2 rounded font-bold transition-all"
                  style={{
                    backgroundColor: '#ff00ff',
                    color: '#1a1a2e',
                    border: '2px solid #ff00ff'
                  }}
                  onClick={(e) => {
                    e.stopPropagation()
                    setCurrentGame(game.id)
                  }}
                >
                  PLAY
                </button>
              </button>
            ))}
          </div>
        </main>

        {sidebarOpen && <GameHistorySidebar history={gameHistory} onClose={() => setSidebarOpen(false)} />}
      </div>
    )
  }

  function TicTacToeGame() {
    const winner = checkWinner(gameState.tictacToe)

    return (
      <GameScreen title="Tic-Tac-Toe" onBack={() => { setCurrentGame(null); restartTicTacToe() }}>
        <div className="flex flex-col lg:flex-row gap-8 items-start">
          <div className="flex-1">
            <div className="mb-6 p-4 rounded" style={{ backgroundColor: '#0f3460', borderLeft: '3px solid #00fff5' }}>
              <p className="text-sm" style={{ color: '#00fff5' }}>Current Turn: <span style={{ color: '#ffff00' }}>{currentTurn}</span></p>
              <p className="text-sm mt-2" style={{ color: '#00fff5' }}>You are: <span style={{ color: '#ff00ff' }}>{playerSymbol}</span></p>
            </div>

            <div className="grid grid-cols-3 gap-2 mb-6 bg-black p-4 rounded">
              {gameState.tictacToe.map((cell, idx) => (
                <button
                  key={idx}
                  onClick={() => handleTicTacToePlacement(idx)}
                  disabled={!!winner}
                  className="w-20 h-20 text-3xl font-bold rounded transition-all"
                  style={{
                    backgroundColor: cell ? '#0f3460' : '#1a1a2e',
                    borderColor: '#00fff5',
                    border: '2px solid #00fff5',
                    color: cell === 'X' ? '#ff00ff' : '#ffff00'
                  }}
                >
                  {cell}
                </button>
              ))}
            </div>

            {winner && (
              <div className="mb-4 p-3 rounded text-center" style={{ backgroundColor: '#1a3a1a', borderLeft: '3px solid #00ff00' }}>
                <p style={{ color: '#00ff00' }}>Winner: <span className="font-bold">{winner}</span></p>
              </div>
            )}

            <div className="flex gap-3">
              <Button onClick={getTicTacToeHint} disabled={agentLoading} className="flex-1" style={{ backgroundColor: '#00fff5', color: '#1a1a2e' }}>
                Get Hint
              </Button>
              <Button onClick={handleAIMove} disabled={agentLoading || currentTurn !== 'O'} className="flex-1" style={{ backgroundColor: '#ff00ff', color: '#1a1a2e' }}>
                AI Move
              </Button>
              <Button onClick={restartTicTacToe} className="flex-1" style={{ backgroundColor: '#ffff00', color: '#1a1a2e' }}>
                <RotateCcw size={16} className="mr-2" /> Restart
              </Button>
            </div>
          </div>

          <AgentChat message={agentResponse} loading={agentLoading} messageRef={messageRef} />
        </div>
      </GameScreen>
    )
  }

  function MemoryMatchGame() {
    const matchedPairs = Math.floor(getMemoryScore() / 2)
    const isComplete = matchedPairs === 8

    return (
      <GameScreen title="Memory Match" onBack={() => { setCurrentGame(null); restartMemory() }}>
        <div className="flex flex-col lg:flex-row gap-8 items-start">
          <div className="flex-1">
            <div className="mb-6 p-4 rounded" style={{ backgroundColor: '#0f3460', borderLeft: '3px solid #00fff5' }}>
              <p className="text-sm" style={{ color: '#00fff5' }}>Pairs Found: <span style={{ color: '#ffff00' }}>{matchedPairs}/8</span></p>
            </div>

            <div className="grid grid-cols-4 gap-3 mb-6">
              {gameState.memory.map((card, idx) => (
                <button
                  key={card.id}
                  onClick={() => handleMemoryFlip(idx)}
                  disabled={card.flipped}
                  className="w-16 h-16 text-2xl rounded font-bold transition-all"
                  style={{
                    backgroundColor: card.flipped ? '#0f3460' : '#1a1a2e',
                    borderColor: card.flipped ? '#00ff00' : '#ff00ff',
                    border: '2px solid',
                    opacity: card.flipped ? 1 : 0.8
                  }}
                >
                  {card.flipped ? card.value : '?'}
                </button>
              ))}
            </div>

            {isComplete && (
              <div className="mb-4 p-3 rounded text-center" style={{ backgroundColor: '#1a3a1a', borderLeft: '3px solid #00ff00' }}>
                <p style={{ color: '#00ff00' }}>All pairs found! Great job!</p>
              </div>
            )}

            <div className="flex gap-3">
              <Button onClick={restartMemory} className="flex-1" style={{ backgroundColor: '#ffff00', color: '#1a1a2e' }}>
                <RotateCcw size={16} className="mr-2" /> Restart
              </Button>
            </div>
          </div>

          <AgentChat message={agentResponse} loading={agentLoading} messageRef={messageRef} />
        </div>
      </GameScreen>
    )
  }

  function NumberGuessingGame() {
    return (
      <GameScreen title="Number Guessing" onBack={() => { setCurrentGame(null); restartNumberGuess() }}>
        <div className="flex flex-col lg:flex-row gap-8 items-start">
          <div className="flex-1">
            <div className="mb-6 p-4 rounded" style={{ backgroundColor: '#0f3460', borderLeft: '3px solid #00fff5' }}>
              <p className="text-sm" style={{ color: '#00fff5' }}>Guess a number between 1 and 100</p>
              <p className="text-sm mt-2" style={{ color: '#ffff00' }}>Attempts: {gameState.numberGuess.attempts}/10</p>
            </div>

            <div className="mb-6 flex gap-2">
              <input
                type="number"
                min="1"
                max="100"
                placeholder="Enter your guess..."
                disabled={gameState.numberGuess.gameOver}
                className="flex-1 px-4 py-3 rounded"
                style={{ backgroundColor: '#1a1a2e', color: '#00fff5', borderColor: '#00fff5', border: '2px solid' }}
                onKeyPress={(e) => {
                  if (e.key === 'Enter') {
                    const value = parseInt((e.target as HTMLInputElement).value)
                    if (value >= 1 && value <= 100) {
                      handleNumberGuess(value)
                      ;(e.target as HTMLInputElement).value = ''
                    }
                  }
                }}
              />
              <Button
                onClick={(e) => {
                  const input = (e.currentTarget.parentElement?.querySelector('input') as HTMLInputElement)
                  const value = parseInt(input.value)
                  if (value >= 1 && value <= 100) {
                    handleNumberGuess(value)
                    input.value = ''
                  }
                }}
                disabled={gameState.numberGuess.gameOver}
                style={{ backgroundColor: '#ff00ff', color: '#1a1a2e' }}
              >
                Guess
              </Button>
            </div>

            <Button onClick={restartNumberGuess} className="w-full" style={{ backgroundColor: '#ffff00', color: '#1a1a2e' }}>
              <RotateCcw size={16} className="mr-2" /> Restart
            </Button>
          </div>

          <AgentChat message={agentResponse} loading={agentLoading} messageRef={messageRef} />
        </div>
      </GameScreen>
    )
  }

  function GameScreen({ title, children, onBack }: { title: string; children: React.ReactNode; onBack: () => void }) {
    return (
      <div className="min-h-screen" style={{ backgroundColor: '#1a1a2e' }}>
        <header className="border-b" style={{ borderColor: '#00fff5', backgroundColor: '#16213e' }}>
          <div className="max-w-7xl mx-auto px-4 py-6 flex justify-between items-center">
            <h1 className="text-3xl font-bold" style={{ color: '#00fff5' }}>{title}</h1>
            <Button onClick={onBack} variant="outline" style={{ color: '#00fff5', borderColor: '#00fff5' }}>
              <Home size={16} className="mr-2" /> Back to Games
            </Button>
          </div>
        </header>

        <main className="max-w-7xl mx-auto px-4 py-8">
          {children}
        </main>
      </div>
    )
  }

  function AgentChat({ message, loading, messageRef }: { message: string; loading: boolean; messageRef: React.RefObject<HTMLDivElement> }) {
    return (
      <Card className="flex-1 lg:w-80" style={{ backgroundColor: '#0f3460', borderColor: '#00fff5' }}>
        <CardHeader style={{ borderBottom: '2px solid #ff00ff' }}>
          <CardTitle style={{ color: '#00fff5' }}>Game Assistant</CardTitle>
        </CardHeader>
        <CardContent className="pt-6">
          <div
            className="min-h-48 p-4 rounded mb-4 flex flex-col justify-end"
            style={{ backgroundColor: '#16213e', borderLeft: '3px solid #ffff00' }}
          >
            {loading && <p style={{ color: '#00fff5' }}>AI is thinking...</p>}
            {message && (
              <div ref={messageRef} style={{ color: '#00fff5' }}>
                {message}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    )
  }

  function GameHistorySidebar({ history, onClose }: { history: GameRecord[]; onClose: () => void }) {
    const totalWins = history.filter(h => h.result === 'win').length
    const winRate = history.length > 0 ? Math.round((totalWins / history.length) * 100) : 0

    return (
      <div
        className="fixed right-0 top-0 h-full w-80 p-6 overflow-y-auto z-50 border-l-2"
        style={{ backgroundColor: '#16213e', borderColor: '#00fff5' }}
      >
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold" style={{ color: '#00fff5' }}>Game History</h2>
          <button onClick={onClose}>
            <X size={20} style={{ color: '#00fff5' }} />
          </button>
        </div>

        <div className="mb-6 p-3 rounded" style={{ backgroundColor: '#0f3460' }}>
          <p className="text-sm" style={{ color: '#00fff5' }}>Total Games: <span style={{ color: '#ffff00' }}>{history.length}</span></p>
          <p className="text-sm mt-2" style={{ color: '#00fff5' }}>Win Rate: <span style={{ color: '#00ff00' }}>{winRate}%</span></p>
        </div>

        <div className="space-y-3">
          {history.slice().reverse().map(record => (
            <div
              key={record.id}
              className="p-3 rounded"
              style={{
                backgroundColor: '#0f3460',
                borderLeft: `3px solid ${record.result === 'win' ? '#00ff00' : record.result === 'loss' ? '#ff0000' : '#ffff00'}`
              }}
            >
              <p className="font-semibold" style={{ color: '#00fff5' }}>{record.game}</p>
              <p className="text-sm" style={{ color: '#b0b0b0' }}>
                {record.result.toUpperCase()} - Score: {record.score}
              </p>
              <p className="text-xs" style={{ color: '#808080' }}>
                {new Date(record.timestamp).toLocaleString()}
              </p>
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (!currentGame) {
    return <GameSelection />
  }

  if (currentGame === 'tictactoe') {
    return <TicTacToeGame />
  }

  if (currentGame === 'memory') {
    return <MemoryMatchGame />
  }

  if (currentGame === 'number') {
    return <NumberGuessingGame />
  }

  return null
}
