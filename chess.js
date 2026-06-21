    const PIECE_SYMBOLS = {
        'r': '♜', 'n': '♞', 'b': '♝', 'q': '♛', 'k': '♚', 'p': '♟',
        'R': '♖', 'N': '♘', 'B': '♗', 'Q': '♕', 'K': '♔', 'P': '♙'
    };

    const PIECE_VALUES = {
        'p': 10, 'n': 30, 'b': 30, 'r': 50, 'q': 90, 'k': 1000,
        'P': 10, 'N': 30, 'B': 30, 'R': 50, 'Q': 90, 'K': 1000
    };

    // Matrix to encourage pieces moving to the center
    const POSITION_WEIGHTS = [
        [ 0,  0,  0,  0,  0,  0,  0,  0],
        [ 0,  1,  1,  1,  1,  1,  1,  0],
        [ 0,  1,  2,  3,  3,  2,  1,  0],
        [ 0,  1,  3,  4,  4,  3,  1,  0],
        [ 0,  1,  3,  4,  4,  3,  1,  0],
        [ 0,  1,  2,  3,  3,  2,  1,  0],
        [ 0,  1,  1,  1,  1,  1,  1,  0],
        [ 0,  0,  0,  0,  0,  0,  0,  0]
    ];

    let boardState = [];
    let turn = 'w'; 
    let selectedSquare = null;
    let legalMoves = [];
    let gameActive = true;
    let isThinking = false; // Locks the board while AI calculates

    const boardElement = document.getElementById('board');
    const statusBar = document.getElementById('statusBar');
    const gameModeSelect = document.getElementById('gameMode');
    const playerColorSelect = document.getElementById('playerColor');
    const aiDifficultySelect = document.getElementById('aiDifficulty');
    const resetBtn = document.getElementById('resetBtn');

    function initGame() {
        boardState = [
            ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'],
            ['p', 'p', 'p', 'p', 'p', 'p', 'p', 'p'],
            ['', '', '', '', '', '', '', ''],
            ['', '', '', '', '', '', '', ''],
            ['', '', '', '', '', '', '', ''],
            ['', '', '', '', '', '', '', ''],
            ['P', 'P', 'P', 'P', 'P', 'P', 'P', 'P'],
            ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R']
        ];
        turn = 'w';
        selectedSquare = null;
        legalMoves = [];
        gameActive = true;
        isThinking = false;
        updateStatus("White's Turn");
        renderBoard();
        
        if (gameModeSelect.value === 'ai' && playerColorSelect.value === 'b' && turn === 'w') {
            makeAIMove();
        }
    }

    function renderBoard() {
        boardElement.innerHTML = '';
        const isRotated = gameModeSelect.value === 'ai' && playerColorSelect.value === 'b';

        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const row = isRotated ? 7 - r : r;
                const col = isRotated ? 7 - c : c;

                const square = document.createElement('div');
                square.classList.add('square');
                square.classList.add((row + col) % 2 === 0 ? 'light' : 'dark');
                square.dataset.row = row;
                square.dataset.col = col;

                const piece = boardState[row][col];
                if (piece) {
                    const pieceEl = document.createElement('div');
                    pieceEl.classList.add('piece');
                    pieceEl.classList.add(piece === piece.toUpperCase() ? 'white-piece' : 'black-piece');
                    pieceEl.innerText = PIECE_SYMBOLS[piece];
                    square.appendChild(pieceEl);
                }

                if (selectedSquare && selectedSquare.row === row && selectedSquare.col === col) {
                    square.classList.add('selected');
                }

                if (legalMoves.some(m => m.row === row && m.col === col)) {
                    square.classList.add('highlighted');
                    if (piece) square.classList.add('has-piece');
                }

                square.addEventListener('click', () => handleSquareClick(row, col));
                boardElement.appendChild(square);
            }
        }
    }

    function handleSquareClick(row, col) {
        if (!gameActive || isThinking) return;
        
        if (gameModeSelect.value === 'ai' && turn !== playerColorSelect.value) return;

        const piece = boardState[row][col];
        const isCurrentTurnPiece = piece && ((turn === 'w' && piece === piece.toUpperCase()) || (turn === 'b' && piece === piece.toLowerCase()));

        if (isCurrentTurnPiece) {
            selectedSquare = { row, col };
            legalMoves = getTrueLegalMoves(row, col, boardState, turn);
            renderBoard();
        } else if (selectedSquare) {
            const move = legalMoves.find(m => m.row === row && m.col === col);
            if (move) {
                executeMove(selectedSquare.row, selectedSquare.col, row, col);
                selectedSquare = null;
                legalMoves = [];
                
                if (checkGameState()) return;

                if (gameActive && gameModeSelect.value === 'ai' && turn !== playerColorSelect.value) {
                    makeAIMove();
                }
            } else {
                selectedSquare = null;
                legalMoves = [];
                renderBoard();
            }
        }
    }

    function executeMove(fromRow, fromCol, toRow, toCol) {
        const piece = boardState[fromRow][fromCol];
        
        // Auto Queen Promotion
        if (piece.toLowerCase() === 'p' && (toRow === 0 || toRow === 7)) {
            boardState[toRow][toCol] = piece === 'P' ? 'Q' : 'q';
        } else {
            boardState[toRow][toCol] = piece;
        }
        
        boardState[fromRow][fromCol] = '';
        turn = turn === 'w' ? 'b' : 'w';
        updateStatus(turn === 'w' ? "White's Turn" : "Black's Turn");
        renderBoard();
    }

    function checkGameState() {
        let allMoves = getAllLegalMoves(turn, boardState);
        if (allMoves.length === 0) {
            if (isInCheck(turn, boardState)) {
                let winnerColor = turn === 'w' ? 'Black' : 'White';
                endGame(`${winnerColor} wins by Checkmate!`, winnerColor);
            } else {
                endGame("Game ends in a Stalemate!", "Draw");
            }
            return true;
        }
        return false;
    }

    // --- MOVE GENERATION AND VALIDATION ---

    function getAllLegalMoves(currentTurn, board) {
        let allMoves = [];
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const p = board[r][c];
                if (p && ((currentTurn === 'w' && p === p.toUpperCase()) || (currentTurn === 'b' && p === p.toLowerCase()))) {
                    let moves = getTrueLegalMoves(r, c, board, currentTurn);
                    moves.forEach(m => allMoves.push({ fromRow: r, fromCol: c, toRow: m.row, toCol: m.col }));
                }
            }
        }
        return allMoves;
    }

    // Filters out moves that would put/leave the player in Check
    function getTrueLegalMoves(row, col, board, currentTurn) {
        let pseudoMoves = generatePseudoLegalMoves(row, col, board);
        let trueMoves = [];
        
        for (let m of pseudoMoves) {
            let tempBoard = board.map(r => [...r]);
            tempBoard[m.row][m.col] = tempBoard[row][col];
            tempBoard[row][col] = '';
            
            if (!isInCheck(currentTurn, tempBoard)) {
                trueMoves.push(m);
            }
        }
        return trueMoves;
    }

    function isInCheck(color, board) {
        let kingChar = color === 'w' ? 'K' : 'k';
        let kr = -1, kc = -1;
        
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                if (board[r][c] === kingChar) { kr = r; kc = c; break; }
            }
            if (kr !== -1) break;
        }
        
        if (kr === -1) return true; 

        let oppColor = color === 'w' ? 'b' : 'w';
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const p = board[r][c];
                if (p && ((oppColor === 'w' && p === p.toUpperCase()) || (oppColor === 'b' && p === p.toLowerCase()))) {
                    let oppMoves = generatePseudoLegalMoves(r, c, board);
                    for (let m of oppMoves) {
                        if (m.row === kr && m.col === kc) return true;
                    }
                }
            }
        }
        return false;
    }

    function generatePseudoLegalMoves(row, col, board) {
        const moves = [];
        const piece = board[row][col];
        if (!piece) return moves;

        const isWhite = piece === piece.toUpperCase();
        const type = piece.toLowerCase();

        const directions = {
            'r': [[1,0], [-1,0], [0,1], [0,-1]],
            'b': [[1,1], [1,-1], [-1,1], [-1,-1]],
            'q': [[1,0], [-1,0], [0,1], [0,-1], [1,1], [1,-1], [-1,1], [-1,-1]],
            'k': [[1,0], [-1,0], [0,1], [0,-1], [1,1], [1,-1], [-1,1], [-1,-1]]
        };

        if (type === 'p') {
            const dir = isWhite ? -1 : 1;
            const startRow = isWhite ? 6 : 1;

            if (insideBoard(row + dir, col) && !board[row + dir][col]) {
                moves.push({ row: row + dir, col });
                if (row === startRow && !board[row + dir * 2][col]) {
                    moves.push({ row: row + dir * 2, col });
                }
            }
            const captureCols = [col - 1, col + 1];
            captureCols.forEach(c => {
                if (insideBoard(row + dir, c)) {
                    const target = board[row + dir][c];
                    if (target && ((isWhite && target === target.toLowerCase()) || (!isWhite && target === target.toUpperCase()))) {
                        moves.push({ row: row + dir, col: c });
                    }
                }
            });
        } 
        else if (type === 'n') {
            const knightMoves = [ [2,1], [2,-1], [-2,1], [-2,-1], [1,2], [1,-2], [-1,2], [-1,-2] ];
            knightMoves.forEach(m => {
                const nr = row + m[0], nc = col + m[1];
                if (insideBoard(nr, nc)) {
                    const target = board[nr][nc];
                    if (!target || (isWhite && target === target.toLowerCase()) || (!isWhite && target === target.toUpperCase())) {
                        moves.push({ row: nr, col: nc });
                    }
                }
            });
        } 
        else if (type === 'r' || type === 'b' || type === 'q') {
            directions[type].forEach(d => {
                let nr = row + d[0], nc = col + d[1];
                while (insideBoard(nr, nc)) {
                    const target = board[nr][nc];
                    if (!target) {
                        moves.push({ row: nr, col: nc });
                    } else {
                        if ((isWhite && target === target.toLowerCase()) || (!isWhite && target === target.toUpperCase())) {
                            moves.push({ row: nr, col: nc });
                        }
                        break; 
                    }
                    nr += d[0]; nc += d[1];
                }
            });
        } 
        else if (type === 'k') {
            directions['k'].forEach(d => {
                const nr = row + d[0], nc = col + d[1];
                if (insideBoard(nr, nc)) {
                    const target = board[nr][nc];
                    if (!target || (isWhite && target === target.toLowerCase()) || (!isWhite && target === target.toUpperCase())) {
                        moves.push({ row: nr, col: nc });
                    }
                }
            });
        }
        return moves;
    }

    function insideBoard(r, c) {
        return r >= 0 && r < 8 && c >= 0 && c < 8;
    }

    // --- AI ENGINE (MINIMAX WITH ALPHA-BETA PRUNING) ---

    function makeAIMove() {
        if (!gameActive) return;
        isThinking = true;
        updateStatus("Computer is thinking...");

        setTimeout(() => {
            let allMoves = getAllLegalMoves(turn, boardState);
            if (allMoves.length === 0) {
                isThinking = false;
                checkGameState();
                return;
            }

            let difficulty = aiDifficultySelect.value;
            let chosenMove;

            if (difficulty === 'easy') {
                chosenMove = allMoves[Math.floor(Math.random() * allMoves.length)];
            } else if (difficulty === 'medium') {
                chosenMove = getBestMove(boardState, 2); 
            } else {
                chosenMove = getBestMove(boardState, 3); 
            }

            if(chosenMove) {
                executeMove(chosenMove.fromRow, chosenMove.fromCol, chosenMove.toRow, chosenMove.toCol);
            }
            
            isThinking = false;
            checkGameState();
        }, 50); // Small delay lets the UI paint the "thinking" text
    }

    function getBestMove(board, depth) {
        let bestScore = turn === 'w' ? -Infinity : Infinity;
        let moves = getAllLegalMoves(turn, board);
        let bestMoves = [];

        for(let m of moves) {
            let tempBoard = board.map(r => [...r]);
            tempBoard[m.toRow][m.toCol] = tempBoard[m.fromRow][m.fromCol];
            tempBoard[m.fromRow][m.fromCol] = '';
            
            if (tempBoard[m.toRow][m.toCol].toLowerCase() === 'p' && (m.toRow === 0 || m.toRow === 7)) {
                tempBoard[m.toRow][m.toCol] = turn === 'w' ? 'Q' : 'q';
            }

            let score = minimax(tempBoard, depth - 1, -Infinity, Infinity, turn === 'b');
            
            if (turn === 'w') {
                if (score > bestScore) { bestScore = score; bestMoves = [m]; }
                else if (score === bestScore) { bestMoves.push(m); }
            } else {
                if (score < bestScore) { bestScore = score; bestMoves = [m]; }
                else if (score === bestScore) { bestMoves.push(m); }
            }
        }
        return bestMoves[Math.floor(Math.random() * bestMoves.length)];
    }

    function minimax(board, depth, alpha, beta, isMaximizing) {
        if (depth === 0) return evaluateBoard(board);
        
        let currentTurn = isMaximizing ? 'w' : 'b';
        let moves = getAllLegalMoves(currentTurn, board);
        
        if (moves.length === 0) {
            if (isInCheck(currentTurn, board)) return isMaximizing ? -99999 : 99999; // Checkmate
            return 0; // Stalemate
        }

        if (isMaximizing) {
            let maxEval = -Infinity;
            for(let m of moves) {
                let tempBoard = board.map(r => [...r]);
                tempBoard[m.toRow][m.toCol] = tempBoard[m.fromRow][m.fromCol];
                tempBoard[m.fromRow][m.fromCol] = '';
                if (tempBoard[m.toRow][m.toCol].toLowerCase() === 'p' && (m.toRow === 0 || m.toRow === 7)) {
                    tempBoard[m.toRow][m.toCol] = 'Q';
                }
                
                let ev = minimax(tempBoard, depth - 1, alpha, beta, false);
                maxEval = Math.max(maxEval, ev);
                alpha = Math.max(alpha, ev);
                if (beta <= alpha) break; // Prune branch
            }
            return maxEval;
        } else {
            let minEval = Infinity;
            for(let m of moves) {
                let tempBoard = board.map(r => [...r]);
                tempBoard[m.toRow][m.toCol] = tempBoard[m.fromRow][m.fromCol];
                tempBoard[m.fromRow][m.fromCol] = '';
                if (tempBoard[m.toRow][m.toCol].toLowerCase() === 'p' && (m.toRow === 0 || m.toRow === 7)) {
                    tempBoard[m.toRow][m.toCol] = 'q';
                }
                
                let ev = minimax(tempBoard, depth - 1, alpha, beta, true);
                minEval = Math.min(minEval, ev);
                beta = Math.min(beta, ev);
                if (beta <= alpha) break; // Prune branch
            }
            return minEval;
        }
    }

    function evaluateBoard(board) {
        let score = 0;
        for(let r=0; r<8; r++) {
            for(let c=0; c<8; c++) {
                const p = board[r][c];
                if(p) {
                    let val = PIECE_VALUES[p];
                    val += POSITION_WEIGHTS[r][c]; // Prioritize holding the center
                    if (p === p.toUpperCase()) score += val; // White
                    else score -= val; // Black
                }
            }
        }
        return score;
    }

    // --- UI UPDATES ---

    function updateStatus(msg) {
        statusBar.innerText = msg;
    }

    function endGame(msg, result) {
        gameActive = false;
        updateStatus(msg);
        
        const modal = document.getElementById('winModal');
        const winTitle = document.getElementById('winTitle');
        const winMessage = document.getElementById('winMessage');
        
        if(result === 'Draw') {
            winTitle.innerText = "It's a Draw! 🤝";
            winTitle.style.color = "#a4b0be";
        } else {
            let pColor = playerColorSelect.value === 'w' ? 'White' : 'Black';
            if (gameModeSelect.value === 'ai') {
                if (result === pColor) {
                    winTitle.innerText = "You Won! 🎉";
                    winTitle.style.color = "#7bed9f";
                } else {
                    winTitle.innerText = "Computer Won 🤖";
                    winTitle.style.color = "#ff4757";
                }
            } else {
                winTitle.innerText = `${result} Wins! 🎉`;
                winTitle.style.color = "#7bed9f";
            }
        }
        
        winMessage.innerText = msg;
        modal.style.display = 'flex';
    }

    function closeModal() {
        document.getElementById('winModal').style.display = 'none';
        initGame();
    }

    gameModeSelect.addEventListener('change', initGame);
    playerColorSelect.addEventListener('change', initGame);
    resetBtn.addEventListener('click', initGame);

    initGame();
