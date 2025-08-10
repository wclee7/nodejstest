const express = require('express');
const path = require('path');
const app = express();
var cors = require('cors');
app.use(cors());
const ejs = require('ejs');
const port = process.env.PORT || 8000;
var bodyParser = require('body-parser');
require('dotenv').config();
var session = require('express-session');
const bcrypt = require('bcrypt');
const saltRounds = 10;


app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(bodyParser.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({ secret: 'wcleeprofile', resave: false, saveUninitialized: true, cookie: { maxAge: 60000 }}));

app.use((req, res, next) => {
    // res.locals.session = req.session;
    res.locals.user_id = "";
    res.locals.name = "";
    if (req.session.admin) {
        res.locals.user_id = req.session.admin.user_id;
        res.locals.name = !req.session.admin.name;    
    }
    
    next();
});


/*
__dirname	현재 파일이 위치한 디렉토리 경로
process.cwd()	Node.js 앱이 실행된 작업 디렉토리 경로
예를 들어, 다른 폴더에서 node ../nodetest/app.js로 실행하면 process.cwd()는 실행한 위치를 기준으로 하고,
 __dirname은 app.js가 있는 위치를 기준으로 함.
*/

const mysql = require('mysql2');
const url = require('url');

const dbUrl = process.env.DATABASE_URL;
const parsedUrl = new URL(dbUrl);

const connection = mysql.createConnection({
  host: parsedUrl.hostname,
  user: parsedUrl.username,
  password: parsedUrl.password,
  database: parsedUrl.pathname.replace('/', ''),
  port: parsedUrl.port
});

connection.query("SET time_zone = '+09:00'", (err) => {
  if (err) {
    console.error('타임존 설정 실패:', err.message);
  } else {
    console.log('타임존이 Asia/Seoul로 설정되었습니다!');
  }
});

// route
app.get('/', (req, res) => {
    console.log(req.session.admin)
    res.render('index');    // ./views/index.ejs 불러와 출력함 
});

app.get('/profile', (req, res) => {
    res.render('profile');    
});

app.get('/contact', (req, res) => {
    res.render('contact');     
});

app.post('/contactProc', (req, res) => {
    const name = req.body.name;
    const phone = req.body.phone;
    const email = req.body.email;
    const message = req.body.message;
    console.log(name);
    console.log(phone);
    console.log(email);
    console.log(message);
    
    var sql = "INSERT INTO nodetest (name, phone, email, message, regdate) VALUES (?,?,?,?, now())";
    connection.query(sql, [name, phone, email, message], (err, result) => {
        if(err){
            console.log(err);
        }else{
            console.log(result);
           // res.send(`[INSERT] 이름 : ${name} 연락처 : ${phone} 메일 : ${email} 메세지 : ${message}`);
           res.send("<script> alert('문의사항이 저장되었습니다!'); location.href = '/contactList'</script>");
        }
    });

});


app.get('/contactList', (req, res) => {
    
    var sql = "SELECT * FROM nodetest order by idx desc";
    connection.query(sql,  (err, result) => {
        if(err){
            console.log(err);
        }else{
            console.log(result);
            res.render('contactList', {list:result});
        }
    });

});


app.get('/contactDelete', (req, res) => {
    
    const idx = req.query.idx;
    var sql = "DELETE FROM nodetest WHERE idx = ? ";
    connection.query(sql, [idx], (err, result) => {
        if(err){ 
            console.log(err);
        }else{
           console.log('삭제결과 : '+result);
           
           res.send(`<script> alert('No: ${idx}, 문의사항이 삭제되었습니다!'); location.href = '/contactList'</script>`);
        }
    });

});


app.get('/login', (req, res) => {
    res.render('login');    // 
});

app.get('/register', (req, res) => {
    res.render('register');
});

app.post('/registerProc', (req, res) => {
    const { user_id, user_pw, name, phone, email } = req.body;

    // Check if user already exists
    var checkUserSql = "SELECT * FROM admin WHERE user_id = ?";
    connection.query(checkUserSql, [user_id], (err, result) => {
        if (err) {
            console.log(err);
            return res.status(500).send('Internal Server Error');
        }

        if (result.length > 0) {
            return res.send("<script> alert('User already exists.'); location.href = '/register'</script>");
        }

        // Hash password
        bcrypt.hash(user_pw, saltRounds, (err, hash) => {
            if (err) {
                console.log(err);
                return res.status(500).send('Error hashing password');
            }

            var insertUserSql = "INSERT INTO admin (user_id, user_pw, name, phone, email, regdate) VALUES (?, ?, ?, ?, ?, now())";
            connection.query(insertUserSql, [user_id, hash, name, phone, email], (err, result) => {
                if (err) {
                    console.log(err);
                    return res.status(500).send('Error registering user');
                }
                res.send("<script> alert('Registration successful!'); location.href = '/login'</script>");
            });
        });
    });
});


app.post('/loginProc', (req, res) => {
    const user_id = req.body.user_id;
    const user_pw = req.body.user_pw;
    
    var sql = "SELECT * FROM admin WHERE user_id = ?";

    connection.query(sql, [user_id], (err, result) => {
        if(err){
            console.log(err);
            return res.status(500).send('Internal Server Error');
        }

        if (result.length > 0) {
            bcrypt.compare(user_pw, result[0].user_pw, (err, isMatch) => {
                if (err) {
                    console.log(err);
                    return res.status(500).send('Error comparing passwords');
                }

                if (isMatch) {
                    req.session.admin = result[0];
                    res.send("<script> alert('로그인 성공!'); location.href = '/'</script>");
                } else {
                    res.send("<script> alert('로그인 실패!'); location.href = '/login'</script>");
                }
            });
        } else {
            res.send("<script> alert('로그인 실패!'); location.href = '/login'</script>");
        } 
    });
});

app.get('/logout', (req, res) => {
    req.session.admin = null;
    res.send("<script> alert('로그아웃 되었습니다!'); location.href = '/'</script>");
});

app.listen(port, () => {
    console.log('서버가 실행되었다네~ 8000!');
});



