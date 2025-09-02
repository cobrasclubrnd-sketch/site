import express from "express";
import sqlite3 from "sqlite3";
import { open } from "sqlite";

const app = express();
app.use(express.json());

let db;

async function init() {
  db = await open({ filename: "./database.sqlite", driver: sqlite3.Database });

  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      username TEXT PRIMARY KEY,
      password TEXT,
      balance INTEGER DEFAULT 0,
      last_bonus_date TEXT
    )
  `);

  await db.run(`INSERT OR IGNORE INTO users(username, password, balance) VALUES ('admin', 'admin', 500)`);
  await db.run(`INSERT OR IGNORE INTO users(username, password, balance) VALUES ('user', 'admin', 0)`);

  // Главная страница
  app.get("/", (req, res) => {
    res.send(`
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <title>Cobras Club</title>
        <style>
          body { font-family: Arial; background:#111; color:#eee; display:flex; flex-direction:column; align-items:center; padding:20px;}
          h1 { color:#ff4444; }
          input { padding:10px; margin:5px; border-radius:5px; border:none; width:200px; }
          button { padding:10px 20px; margin:5px; border-radius:5px; border:none; cursor:pointer; background:#ff4444; color:#fff; font-weight:bold; }
          button:hover { background:#ff6666; }
          #actions { margin-top:20px; display:none; }
          #result { margin-top:20px; background:#222; padding:15px; border-radius:10px; width:300px; min-height:50px; white-space:pre-wrap; }
          #balance { font-weight:bold; margin-top:10px; color:#44ff44; }
        </style>
      </head>
      <body>
        <h1>Cobras Club</h1>
        <div>
          <input id="username" placeholder="Username"><br>
          <input id="password" type="password" placeholder="Password"><br>
          <button onclick="registerUser()">Регистрация</button>
          <button onclick="loginUser()">Логин</button>
        </div>
        <div id="actions">
          <button onclick="dailyBonus()">Получить бонус</button>
          <button onclick="openCase()">Открыть кейс</button>
          <div id="balance"></div>
        </div>
        <div id="result"></div>

        <script>
          let currentUser = "";
          let currentBalance = 0;

          async function registerUser() {
            const username = document.getElementById('username').value;
            const password = document.getElementById('password').value;
            const res = await fetch('/register', {
              method: 'POST',
              headers: {'Content-Type': 'application/json'},
              body: JSON.stringify({username, password})
            });
            const data = await res.json();
            document.getElementById('result').innerText = JSON.stringify(data, null, 2);
          }

          async function loginUser() {
            const username = document.getElementById('username').value;
            const password = document.getElementById('password').value;
            const res = await fetch('/login', {
              method: 'POST',
              headers: {'Content-Type': 'application/json'},
              body: JSON.stringify({username, password})
            });
            const data = await res.json();
            document.getElementById('result').innerText = JSON.stringify(data, null, 2);
            if(data.success) {
              currentUser = username;
              currentBalance = data.balance;
              document.getElementById('actions').style.display = 'block';
              updateBalance();
            }
          }

          function updateBalance() {
            document.getElementById('balance').innerText = 'Баланс: ' + currentBalance + '💰';
          }

          async function dailyBonus() {
            if(!currentUser) return alert('Сначала войдите');
            const res = await fetch('/bonus/daily', {
              method: 'POST',
              headers: {'Content-Type': 'application/json'},
              body: JSON.stringify({username: currentUser})
            });
            const data = await res.json();
            document.getElementById('result').innerText = JSON.stringify(data, null, 2);
            if(data.newBalance !== undefined) {
              currentBalance = data.newBalance;
              updateBalance();
            }
          }

          async function openCase() {
            if(!currentUser) return alert('Сначала войдите');
            const res = await fetch('/case/open', {
              method: 'POST',
              headers: {'Content-Type': 'application/json'},
              body: JSON.stringify({username: currentUser})
            });
            const data = await res.json();
            document.getElementById('result').innerText = JSON.stringify(data, null, 2);
            if(data.newBalance !== undefined) {
              currentBalance = data.newBalance;
              updateBalance();
            }
          }
        </script>
      </body>
      </html>
    `);
  });

  // API
  app.post("/register", async (req, res) => {
    const { username, password } = req.body;
    if(!username || !password) return res.status(400).json({error:"Введите username и password"});
    const exists = await db.get("SELECT * FROM users WHERE username=?", username);
    if(exists) return res.status(400).json({error:"Пользователь уже существует"});
    await db.run("INSERT INTO users(username,password,balance) VALUES(?,?,?)", username, password, 0);
    res.json({success:true, message:"Пользователь зарегистрирован"});
  });

  app.post("/login", async (req,res)=>{
    const {username,password} = req.body;
    const user = await db.get("SELECT * FROM users WHERE username=? AND password=?", username,password);
    if(!user) return res.status(400).json({error:"Неверный логин или пароль"});
    res.json({success:true, username:user.username, balance:user.balance});
  });

  app.post("/bonus/daily", async(req,res)=>{
    const {username} = req.body;
    const user = await db.get("SELECT * FROM users WHERE username=?", username);
    if(!user) return res.status(400).json({error:"Пользователь не найден"});
    const today = new Date().toDateString();
    if(user.last_bonus_date===today) return res.status(400).json({error:"Бонус уже получен сегодня"});
    const bonus = 100;
    const newBalance = user.balance + bonus;
    await db.run("UPDATE users SET balance=?, last_bonus_date=? WHERE username=?", newBalance, today, username);
    res.json({bonus, newBalance});
  });

  app.post("/case/open", async(req,res)=>{
    const {username} = req.body;
    const user = await db.get("SELECT * FROM users WHERE username=?", username);
    if(!user) return res.status(400).json({error:"Пользователь не найден"});
    const casePrice = 100;
    if(user.balance<casePrice) return res.status(400).json({error:"Недостаточно средств"});
    const prizes = [50,100,200,500];
    const prize = prizes[Math.floor(Math.random()*prizes.length)];
    const newBalance = user.balance - casePrice + prize;
    await db.run("UPDATE users SET balance=? WHERE username=?", newBalance, username);
    res.json({spent:casePrice, prize, newBalance});
  });

  const PORT = 3001;
  app.listen(PORT, ()=>console.log(`Server running on http://localhost:\${PORT}`));
}

init();
