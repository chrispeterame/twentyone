class BlackjackGame {
    constructor() {
        this.dealer = {
            hand: [],
            score: 0,
            status: 'waiting'
        };
        
        this.aiPlayers = [];
        this.deck = [];
        this.gamePhase = 'idle';
        this.currentAiIndex = -1;
        this.aiCounter = 0;
        this.canSplit = false;
        this.splitHands = [];
        this.currentSplitIndex = -1;
        
        this.totalWins = 0;
        this.totalLosses = 0;
        this.totalPushes = 0;
        this.totalGames = 0;
        
        this.init();
    }
    
    init() {
        this.bindEvents();
        this.createDeck();
        this.addAiPlayer();
        this.addAiPlayer();
    }
    
    createDeck() {
        this.deck = [];
        const suits = ['♥', '♦', '♣', '♠'];
        const values = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
        
        for (let suit of suits) {
            for (let value of values) {
                this.deck.push({
                    suit: suit,
                    value: value,
                    isRed: suit === '♥' || suit === '♦'
                });
            }
        }
        
        this.shuffleDeck();
    }
    
    shuffleDeck() {
        for (let i = this.deck.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]];
        }
    }
    
    dealCard() {
        if (this.deck.length === 0) {
            this.createDeck();
        }
        return this.deck.pop();
    }
    
    calculateScore(hand) {
        let score = 0;
        let aces = 0;
        
        for (let card of hand) {
            if (card.value === 'A') {
                score += 11;
                aces++;
            } else if (['K', 'Q', 'J'].includes(card.value)) {
                score += 10;
            } else {
                score += parseInt(card.value);
            }
        }
        
        while (score > 21 && aces > 0) {
            score -= 10;
            aces--;
        }
        
        return score;
    }
    
    isBlackjack(hand) {
        return hand.length === 2 && this.calculateScore(hand) === 21;
    }
    
    canSplitHand(hand) {
        if (hand.length !== 2) return false;
        const getCardValue = (card) => {
            if (['K', 'Q', 'J'].includes(card.value)) return 10;
            if (card.value === 'A') return 'A';
            return parseInt(card.value);
        };
        return getCardValue(hand[0]) === getCardValue(hand[1]);
    }
    
    startNewGame() {
        this.gamePhase = 'idle';
        this.currentAiIndex = -1;
        this.splitHands = [];
        this.currentSplitIndex = -1;
        this.canSplit = false;
        
        this.createDeck();
        
        for (let ai of this.aiPlayers) {
            ai.hand = [];
            ai.score = 0;
            ai.status = 'waiting';
            ai.isBlackjack = false;
            ai.bet = 100;
        }
        
        this.dealer.hand = [];
        this.dealer.score = 0;
        this.dealer.status = 'waiting';
        this.dealer.isBlackjack = false;
        
        this.gamePhase = 'dealing';
        this.initialDeal();
    }
    
    initialDeal() {
        for (let ai of this.aiPlayers) {
            ai.hand.push(this.dealCard());
            ai.hand.push(this.dealCard());
            ai.score = this.calculateScore(ai.hand);
            ai.isBlackjack = this.isBlackjack(ai.hand);
            if (ai.isBlackjack) {
                ai.status = 'blackjack';
            }
        }
        
        this.dealer.hand.push(this.dealCard());
        this.dealer.hand.push(this.dealCard());
        this.dealer.score = this.calculateScore(this.dealer.hand);
        this.dealer.isBlackjack = this.isBlackjack(this.dealer.hand);
        
        this.render();
        
        if (this.dealer.isBlackjack) {
            this.dealer.status = 'blackjack';
            this.gamePhase = 'gameover';
            this.determineWinners();
            this.render();
            return;
        }
        
        const allAiBlackjack = this.aiPlayers.every(ai => ai.isBlackjack);
        if (allAiBlackjack && !this.dealer.isBlackjack) {
            this.gamePhase = 'gameover';
            this.determineWinners();
            this.render();
            return;
        }
        
        this.gamePhase = 'aiTurn';
        this.updateGameStatus('AI闲家回合...');
        this.updateButtons(false);
        this.currentAiIndex = 0;
        this.processNextAi();
        this.render();
    }
    
    playerHit() {
        if (this.gamePhase !== 'dealerTurn') return;
        
        if (this.splitHands.length > 0 && this.currentSplitIndex >= 0) {
            const splitHand = this.splitHands[this.currentSplitIndex];
            splitHand.hand.push(this.dealCard());
            splitHand.score = this.calculateScore(splitHand.hand);
            
            if (splitHand.score > 21) {
                splitHand.status = 'bust';
                this.nextSplitHand();
            }
            
            this.render();
            return;
        }
        
        this.dealer.hand.push(this.dealCard());
        this.dealer.score = this.calculateScore(this.dealer.hand);
        
        this.canSplit = false;
        this.updateSplitButton();
        
        if (this.dealer.score > 21) {
            this.dealer.status = 'bust';
            this.gamePhase = 'dealerBust';
            this.updateGameStatus('爆牌！你超过了21点');
            this.updateButtons(false);
            this.determineWinners();
        } else if (this.dealer.score === 21) {
            this.playerStand();
        }
        
        this.render();
    }
    
    playerStand() {
        if (this.gamePhase !== 'dealerTurn') return;
        
        if (this.splitHands.length > 0 && this.currentSplitIndex >= 0) {
            const splitHand = this.splitHands[this.currentSplitIndex];
            splitHand.status = 'stand';
            this.nextSplitHand();
            this.render();
            return;
        }
        
        this.dealer.status = 'stand';
        this.gamePhase = 'gameover';
        this.updateGameStatus('游戏结束，正在结算...');
        this.updateButtons(false);
        this.determineWinners();
        this.render();
    }
    
    playerSplit() {
        if (this.gamePhase !== 'dealerTurn' || !this.canSplit) return;
        
        const card1 = this.dealer.hand[0];
        const card2 = this.dealer.hand[1];
        
        this.splitHands = [
            {
                hand: [card1],
                score: this.calculateScore([card1]),
                status: 'playing',
                isSplit: true
            },
            {
                hand: [card2],
                score: this.calculateScore([card2]),
                status: 'waiting',
                isSplit: true
            }
        ];
        
        this.splitHands[0].hand.push(this.dealCard());
        this.splitHands[0].score = this.calculateScore(this.splitHands[0].hand);
        
        this.currentSplitIndex = 0;
        this.canSplit = false;
        this.updateSplitButton();
        
        this.dealer.hand = [];
        this.dealer.status = 'split';
        
        this.updateGameStatus('分牌成功！现在玩第一手牌');
        this.render();
    }
    
    nextSplitHand() {
        this.currentSplitIndex++;
        
        if (this.currentSplitIndex >= this.splitHands.length) {
            this.currentSplitIndex = -1;
            this.gamePhase = 'gameover';
            this.updateGameStatus('游戏结束，正在结算...');
            this.updateButtons(false);
            this.determineWinners();
            return;
        }
        
        const splitHand = this.splitHands[this.currentSplitIndex];
        splitHand.hand.push(this.dealCard());
        splitHand.score = this.calculateScore(splitHand.hand);
        splitHand.status = 'playing';
        
        this.updateGameStatus(`现在玩第${this.currentSplitIndex + 1}手牌`);
        
        if (splitHand.score > 21) {
            splitHand.status = 'bust';
            this.nextSplitHand();
        }
    }
    
    processNextAi() {
        if (this.currentAiIndex >= this.aiPlayers.length) {
            this.gamePhase = 'dealerTurn';
            this.updateGameStatus('你的回合 - 请选择要牌、停止或分牌（如果可用）');
            this.canSplit = this.canSplitHand(this.dealer.hand);
            this.updateSplitButton();
            this.updateButtons(true);
            this.render();
            return;
        }
        
        const ai = this.aiPlayers[this.currentAiIndex];
        
        if (ai.isBlackjack) {
            ai.status = 'blackjack';
            this.currentAiIndex++;
            this.render();
            setTimeout(() => this.processNextAi(), 1000);
            return;
        }
        
        ai.status = 'playing';
        this.render();
        
        this.aiDecision(ai);
    }
    
    aiDecision(ai) {
        const makeDecision = () => {
            const score = ai.score;
            const dealerUpCard = this.dealer.hand[0];
            const dealerUpValue = this.getCardValue(dealerUpCard);
            
            if (score < 17) {
                this.aiHit(ai);
            } else if (score === 17) {
                if (this.isSoftHand(ai.hand)) {
                    this.aiHit(ai);
                } else {
                    this.aiStand(ai);
                }
            } else {
                this.aiStand(ai);
            }
        };
        
        setTimeout(makeDecision, 1000);
    }
    
    getCardValue(card) {
        if (card.value === 'A') return 11;
        if (['K', 'Q', 'J'].includes(card.value)) return 10;
        return parseInt(card.value);
    }
    
    isSoftHand(hand) {
        let score = 0;
        let aces = 0;
        
        for (let card of hand) {
            if (card.value === 'A') {
                score += 11;
                aces++;
            } else if (['K', 'Q', 'J'].includes(card.value)) {
                score += 10;
            } else {
                score += parseInt(card.value);
            }
        }
        
        return aces > 0 && score <= 21;
    }
    
    aiHit(ai) {
        ai.hand.push(this.dealCard());
        ai.score = this.calculateScore(ai.hand);
        
        if (ai.score > 21) {
            ai.status = 'bust';
            this.currentAiIndex++;
            this.render();
            setTimeout(() => this.processNextAi(), 1000);
        } else {
            this.render();
            this.aiDecision(ai);
        }
    }
    
    aiStand(ai) {
        ai.status = 'stand';
        this.currentAiIndex++;
        this.render();
        setTimeout(() => this.processNextAi(), 1000);
    }
    
    determineWinners() {
        const dealerScore = this.dealer.score;
        const dealerBust = dealerScore > 21;
        const dealerBlackjack = this.dealer.isBlackjack;
        
        let result = '';
        let totalRoundWins = 0;
        let totalRoundLosses = 0;
        let totalRoundPushes = 0;
        
        if (this.splitHands.length > 0) {
            for (let i = 0; i < this.splitHands.length; i++) {
                const splitHand = this.splitHands[i];
                const aiResults = [];
                let handWins = 0;
                let handLosses = 0;
                let handPushes = 0;
                
                for (let ai of this.aiPlayers) {
                    const aiResult = this.compareHands(splitHand, ai, dealerBust);
                    aiResults.push({ ai: ai, result: aiResult });
                    
                    if (aiResult === 'dealer') {
                        ai.status = 'lose';
                        handWins++;
                        totalRoundWins++;
                    } else if (aiResult === 'player') {
                        ai.status = 'win';
                        handLosses++;
                        totalRoundLosses++;
                    } else {
                        ai.status = 'push';
                        handPushes++;
                        totalRoundPushes++;
                    }
                }
                
                let handResult = '';
                if (splitHand.status === 'bust') {
                    handResult = `第${i + 1}手牌：赢${handWins}，输${handLosses}，平${handPushes}`;
                    splitHand.result = handWins > handLosses ? 'win' : (handLosses > handWins ? 'lose' : 'push');
                } else if (dealerBlackjack) {
                    handResult = `第${i + 1}手牌：庄家Blackjack，赢${handWins}，输${handLosses}，平${handPushes}`;
                    splitHand.result = handWins > handLosses ? 'win' : (handLosses > handWins ? 'lose' : 'push');
                } else if (dealerBust) {
                    handResult = `第${i + 1}手牌：赢${handWins}，输${handLosses}，平${handPushes}`;
                    splitHand.result = handWins > handLosses ? 'win' : (handLosses > handWins ? 'lose' : 'push');
                } else {
                    handResult = `第${i + 1}手牌：赢${handWins}，输${handLosses}，平${handPushes}`;
                    splitHand.result = handWins > handLosses ? 'win' : (handLosses > handWins ? 'lose' : 'push');
                }
                
                result += handResult + ' ';
            }
        } else {
            let gameWins = 0;
            let gameLosses = 0;
            let gamePushes = 0;
            
            const aiResults = [];
            
            for (let ai of this.aiPlayers) {
                const aiResult = this.compareHands(this.dealer, ai, dealerBust);
                aiResults.push({ ai: ai, result: aiResult });
                
                if (aiResult === 'dealer') {
                    ai.status = 'lose';
                    gameWins++;
                    totalRoundWins++;
                } else if (aiResult === 'player') {
                    ai.status = 'win';
                    gameLosses++;
                    totalRoundLosses++;
                } else {
                    ai.status = 'push';
                    gamePushes++;
                    totalRoundPushes++;
                }
            }
            
            if (dealerBlackjack) {
                result = `Blackjack！赢: ${gameWins}, 输: ${gameLosses}, 平: ${gamePushes}`;
            } else if (dealerBust) {
                result = `游戏结束！赢: ${gameWins}, 输: ${gameLosses}, 平: ${gamePushes}`;
            } else {
                result = `游戏结束！赢: ${gameWins}, 输: ${gameLosses}, 平: ${gamePushes}`;
            }
        }
        
        this.totalGames++;
        this.totalWins += totalRoundWins;
        this.totalLosses += totalRoundLosses;
        this.totalPushes += totalRoundPushes;
        
        this.updateStats();
        
        if (this.totalGames === 5) {
            setTimeout(() => {
                alert('庄家总是输少赢多，我们作为闲家，几乎不可能从赌场盈利。');
            }, 500);
        }
        
        this.updateGameStatus(result);
    }
    
    updateStats() {
        document.getElementById('total-wins').textContent = this.totalWins;
        document.getElementById('total-losses').textContent = this.totalLosses;
        document.getElementById('total-pushes').textContent = this.totalPushes;
        document.getElementById('total-games').textContent = this.totalGames;
    }
    
    compareHands(dealerHand, player, dealerBust) {
        const dealerScore = dealerHand.score;
        const playerScore = player.score;
        const playerBlackjack = player.isBlackjack;
        
        if (playerBlackjack) {
            return 'player';
        }
        
        if (dealerBust && playerScore > 21) {
            return 'push';
        }
        
        if (playerScore > 21) {
            return 'dealer';
        }
        
        if (dealerBust) {
            return 'dealer';
        }
        
        if (dealerScore > playerScore) {
            return 'dealer';
        } else if (dealerScore < playerScore) {
            return 'player';
        } else {
            return 'dealer';
        }
    }
    
    addAiPlayer() {
        this.aiCounter++;
        this.aiPlayers.push({
            id: this.aiCounter,
            name: `AI玩家 ${this.aiCounter}`,
            hand: [],
            score: 0,
            status: 'waiting',
            isBlackjack: false,
            bet: 100
        });
        this.renderAiList();
        this.render();
    }
    
    removeAiPlayer(id) {
        if (this.aiPlayers.length <= 1) {
            alert('至少需要保留一个AI玩家！');
            return;
        }
        
        if (this.gamePhase !== 'idle') {
            alert('游戏进行中无法删除AI玩家！');
            return;
        }
        
        this.aiPlayers = this.aiPlayers.filter(ai => ai.id !== id);
        this.renderAiList();
        this.render();
    }
    
    renderCard(card, hidden = false, isFaceDown = false) {
        const cardDiv = document.createElement('div');
        
        if (hidden) {
            cardDiv.className = 'card hidden';
        } else {
            cardDiv.className = `card ${card.isRed ? 'red' : 'black'} ${isFaceDown ? 'face-down' : 'face-up'}`;
            
            const topDiv = document.createElement('div');
            topDiv.className = 'top';
            topDiv.textContent = `${card.value}${card.suit}`;
            
            const middleDiv = document.createElement('div');
            middleDiv.className = 'middle';
            middleDiv.textContent = card.suit;
            
            const bottomDiv = document.createElement('div');
            bottomDiv.className = 'bottom';
            bottomDiv.textContent = `${card.value}${card.suit}`;
            
            cardDiv.appendChild(topDiv);
            cardDiv.appendChild(middleDiv);
            cardDiv.appendChild(bottomDiv);
            
            if (isFaceDown) {
                const label = document.createElement('div');
                label.className = 'card-label';
                label.textContent = '暗牌';
                cardDiv.appendChild(label);
            }
        }
        
        return cardDiv;
    }
    
    renderHand(handElement, hand, hideFirst = false, markFaceDown = false) {
        handElement.innerHTML = '';
        
        for (let i = 0; i < hand.length; i++) {
            const card = hand[i];
            const hidden = hideFirst && i === 1;
            const isFaceDown = markFaceDown && i === 1;
            handElement.appendChild(this.renderCard(card, hidden, isFaceDown));
        }
    }
    
    render() {
        const dealerHandElement = document.getElementById('dealer-hand');
        const dealerScoreElement = document.getElementById('dealer-score');
        
        if (this.splitHands.length > 0) {
            dealerHandElement.innerHTML = '';
            
            for (let i = 0; i < this.splitHands.length; i++) {
                const splitHand = this.splitHands[i];
                const handContainer = document.createElement('div');
                handContainer.className = 'split-hand';
                handContainer.style.border = this.currentSplitIndex === i ? '2px solid #ff9800' : '2px solid transparent';
                handContainer.style.padding = '10px';
                handContainer.style.borderRadius = '5px';
                handContainer.style.margin = '5px';
                
                const title = document.createElement('h4');
                title.style.color = 'white';
                title.textContent = `第${i + 1}手牌 (${splitHand.status === 'bust' ? '爆牌' : splitHand.status === 'stand' ? '停止' : '进行中'}) - 点数: ${splitHand.score}`;
                if (splitHand.result) {
                    title.textContent += ` (${splitHand.result === 'win' ? '赢' : splitHand.result === 'lose' ? '输' : '平'})`;
                }
                handContainer.appendChild(title);
                
                const handDiv = document.createElement('div');
                handDiv.className = 'hand';
                handDiv.style.minHeight = 'auto';
                this.renderHand(handDiv, splitHand.hand);
                handContainer.appendChild(handDiv);
                
                dealerHandElement.appendChild(handContainer);
            }
            
            dealerScoreElement.textContent = '分牌模式';
        } else {
            const markSecondCardAsFaceDown = (this.gamePhase === 'aiTurn' || this.gamePhase === 'dealerTurn') && this.dealer.hand.length >= 2;
            
            this.renderHand(dealerHandElement, this.dealer.hand, false, markSecondCardAsFaceDown);
            
            if (markSecondCardAsFaceDown) {
                const visibleCard = this.dealer.hand[0];
                const faceDownCard = this.dealer.hand[1];
                const visibleScore = this.calculateScore([visibleCard]);
                dealerScoreElement.textContent = `明牌: ${visibleCard.value}${visibleCard.suit} (${visibleScore}点) | 暗牌: ${faceDownCard.value}${faceDownCard.suit} | 总计: ${this.dealer.score}点`;
            } else {
                dealerScoreElement.textContent = `点数: ${this.dealer.score}`;
            }
        }
        
        this.renderAiPlayers();
    }
    
    renderAiPlayers() {
        const aiPlayersContainer = document.getElementById('ai-players');
        aiPlayersContainer.innerHTML = '';
        
        for (let ai of this.aiPlayers) {
            const aiDiv = document.createElement('div');
            aiDiv.className = 'ai-player';
            
            const nameHeading = document.createElement('h4');
            nameHeading.textContent = ai.name;
            aiDiv.appendChild(nameHeading);
            
            const statusDiv = document.createElement('div');
            statusDiv.className = `ai-status ${ai.status}`;
            let statusText = '';
            switch (ai.status) {
                case 'waiting': statusText = '等待中'; break;
                case 'playing': statusText = '思考中...'; break;
                case 'bust': statusText = '爆牌！'; break;
                case 'stand': statusText = '停止'; break;
                case 'blackjack': statusText = 'Blackjack!'; break;
                case 'win': statusText = '赢！'; break;
                case 'lose': statusText = '输'; break;
                case 'push': statusText = '平局'; break;
            }
            statusDiv.textContent = statusText;
            aiDiv.appendChild(statusDiv);
            
            const handDiv = document.createElement('div');
            handDiv.className = 'hand';
            this.renderHand(handDiv, ai.hand);
            aiDiv.appendChild(handDiv);
            
            const scoreDiv = document.createElement('div');
            scoreDiv.className = 'ai-score';
            scoreDiv.textContent = `点数: ${ai.score}`;
            aiDiv.appendChild(scoreDiv);
            
            aiPlayersContainer.appendChild(aiDiv);
        }
    }
    
    renderAiList() {
        const aiListContainer = document.getElementById('ai-list');
        aiListContainer.innerHTML = '';
        
        for (let ai of this.aiPlayers) {
            const aiItem = document.createElement('div');
            aiItem.className = 'ai-item';
            
            const nameSpan = document.createElement('span');
            nameSpan.textContent = ai.name;
            aiItem.appendChild(nameSpan);
            
            const removeBtn = document.createElement('button');
            removeBtn.className = 'btn btn-danger';
            removeBtn.textContent = '删除';
            removeBtn.onclick = () => this.removeAiPlayer(ai.id);
            aiItem.appendChild(removeBtn);
            
            aiListContainer.appendChild(aiItem);
        }
    }
    
    updateGameStatus(message) {
        const gameStatusElement = document.getElementById('game-status');
        gameStatusElement.textContent = message;
        
        gameStatusElement.className = 'game-status';
        if (message.toLowerCase().includes('赢')) {
            gameStatusElement.classList.add('win');
        } else if (message.toLowerCase().includes('输')) {
            gameStatusElement.classList.add('lose');
        } else if (message.toLowerCase().includes('平')) {
            gameStatusElement.classList.add('push');
        } else if (message.toLowerCase().includes('blackjack')) {
            gameStatusElement.classList.add('blackjack');
        }
    }
    
    updateButtons(enabled) {
        const hitBtn = document.getElementById('hit');
        const standBtn = document.getElementById('stand');
        const newGameBtn = document.getElementById('new-game');
        const addAiBtn = document.getElementById('add-ai');
        
        hitBtn.disabled = !enabled;
        standBtn.disabled = !enabled;
        
        newGameBtn.disabled = enabled && this.gamePhase !== 'idle';
        addAiBtn.disabled = enabled && this.gamePhase !== 'idle';
    }
    
    updateSplitButton() {
        const splitBtn = document.getElementById('split');
        splitBtn.disabled = !this.canSplit;
    }
    
    bindEvents() {
        document.getElementById('hit').addEventListener('click', () => this.playerHit());
        document.getElementById('stand').addEventListener('click', () => this.playerStand());
        document.getElementById('split').addEventListener('click', () => this.playerSplit());
        document.getElementById('new-game').addEventListener('click', () => this.startNewGame());
        document.getElementById('add-ai').addEventListener('click', () => this.addAiPlayer());
    }
}

const game = new BlackjackGame();