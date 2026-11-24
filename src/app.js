require('dotenv').config();

const path = require('path');
const express = require('express');
const { engine } = require('express-handlebars');
const session = require('express-session');
const SequelizeStore = require('connect-session-sequelize')(session.Store);

const sequelize = require('./banco/database');

const { Usuario } = require('./models/relacionamentos');

const app = express();

const sessionStore = new SequelizeStore({
    db: sequelize
});

// Formatação da data para evitar Invalid Date e problemas de fuso horário.
function formatDate(data) {

    if (!data) {
        return '';
    }

    const valor = String(data).slice(0, 10);

    const partes = valor.split('-');

    if (
        partes.length === 3 &&
        partes.every((parte) => /^\d+$/.test(parte))
    ) {

        const [ano, mes, dia] = partes.map(Number);

        const teste = new Date(ano, mes - 1, dia);

        if (
            teste.getFullYear() === ano &&
            teste.getMonth() === mes - 1 &&
            teste.getDate() === dia
        ) {

            return teste.toLocaleDateString('pt-BR');

        }

    }

    const dataConvertida = new Date(data);

    return Number.isNaN(dataConvertida.getTime())
        ? ''
        : dataConvertida.toLocaleDateString('pt-BR');

}

// Configuração do Handlebars.
app.engine('handlebars', engine({

    defaultLayout: 'main',

    layoutsDir: path.join(__dirname, 'views/layouts'),

    partialsDir: path.join(__dirname, 'views/partials'),

    helpers: {

        eq: (a, b) => a === b,

        formatDate

    }

}));

app.set('view engine', 'handlebars');

app.set('views', path.join(__dirname, 'views'));

// Configurações do Express.
app.use(express.urlencoded({
    extended: true
}));

app.use(express.json());

app.use(express.static(path.join(__dirname, '../public')));

// Configuração das sessões.
app.use(session({

    secret: process.env.SESSION_SECRET || 'arena-sports-chave-local',

    store: sessionStore,

    resave: false,

    saveUninitialized: false,

    cookie: {

        httpOnly: true,

        maxAge: 1000 * 60 * 60 * 24

    }

}));

// Identificar usuário conectado.
app.use(async (req, res, next) => {

    try {

        res.locals.usuarioLogado = null;

        if (req.session.usuarioId) {

            res.locals.usuarioLogado = await Usuario.findByPk(
                req.session.usuarioId,
                {
                    attributes: ['id', 'nome', 'email', 'tipo']
                }
            );

        }

        next();

    } catch (erro) {

        next(erro);

    }

});

// Rotas do projeto.
app.use('/', require('./routes/index'));

app.use('/', require('./routes/usuarios'));

app.use('/lances', require('./routes/lances'));

app.use('/campeonatos', require('./routes/campeonatos'));
app.use('/', require('./routes/times'));

// Tratamento de erros.
app.use((erro, req, res, next) => {

    console.error('Erro na aplicação:', erro);

    res.status(500).send(
        'Ocorreu um erro interno. Confira o terminal para mais detalhes.'
    );

});

// Inicialização.
async function iniciar() {

    try {

        await sequelize.authenticate();

        console.log('MySQL conectado com sucesso!');

        // Cria as novas tabelas sem apagar os dados existentes.
        await sequelize.sync();

        await sessionStore.sync();

        console.log('Tabelas sincronizadas!');

        app.listen(process.env.PORT || 3000, () => {

            console.log(
                `Arena Sports rodando em http://localhost:${process.env.PORT || 3000}`
            );

        });

    } catch (erro) {

        console.error('Erro ao iniciar:', erro);

    }

}

iniciar();