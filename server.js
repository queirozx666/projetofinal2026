// Servidor da Loja do Zé
// O navegador conversa com ESTE servidor (mesma origem, então não há CORS).
// Só o servidor conversa com o Neon, e a senha do banco nunca chega ao navegador.
const http = require('http')
const fs = require('fs')
const path = require('path')
const { executarQueryNeon } = require('./script_db_quantum.js')

const PORTA = process.env.PORT || 3001

const arquivos = {
    '/': { arquivo: 'index.html', tipo: 'text/html; charset=utf-8' },
    '/index.html': { arquivo: 'index.html', tipo: 'text/html; charset=utf-8' },
    '/app.js': { arquivo: 'app.js', tipo: 'text/javascript; charset=utf-8' },
    '/style.css': { arquivo: 'style.css', tipo: 'text/css; charset=utf-8' }
}

function responderJSON(res, status, dados) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify(dados))
}

function lerCorpo(req) {
    return new Promise((resolve, reject) => {
        if (req.body && typeof req.body === 'object') {
            return resolve(req.body)
        }
        if (typeof req.body === 'string') {
            try { return resolve(JSON.parse(req.body || '{}')) }
            catch (erro) { return reject(erro) }
        }

        let corpo = ''
        req.on('data', pedaco => { corpo += pedaco })
        req.on('end', () => {
            try { resolve(JSON.parse(corpo || '{}')) }
            catch (erro) { reject(erro) }
        })
        req.on('error', reject)
    })
}

function servirArquivo(res, rota) {
    const caminhoArquivo = path.join(__dirname, rota.arquivo)
    fs.readFile(caminhoArquivo, (err, conteudo) => {
        if (err) {
            res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' })
            return res.end('Erro ao carregar arquivo')
        }
        res.writeHead(200, { 'Content-Type': rota.tipo })
        res.end(conteudo)
    })
}

async function tratarRequisicao(req, res) {
    const urlLimpa = new URL(req.url, `http://${req.headers.host || 'localhost'}`).pathname

    // GET /api/categorias -> lista as categorias
    if (urlLimpa === '/api/categorias' && req.method === 'GET') {
        const linhas = await executarQueryNeon('SELECT * FROM categorias ORDER BY id_categoria')
        if (linhas === null) return responderJSON(res, 500, { erro: 'Falha ao consultar o banco' })
        return responderJSON(res, 200, linhas)
    }

    // POST /api/categorias -> cadastra uma categoria nova
    if (urlLimpa === '/api/categorias' && req.method === 'POST') {
        let corpo
        try { corpo = await lerCorpo(req) }
        catch { return responderJSON(res, 400, { erro: 'JSON inválido' }) }

        const descricao = (corpo.descricao || '').trim()
        if (!descricao) return responderJSON(res, 400, { erro: 'Informe a descrição' })

        const linhas = await executarQueryNeon(
            'INSERT INTO categorias (descricao) VALUES ($1) RETURNING *',
            [descricao]
        )
        if (linhas === null) return responderJSON(res, 500, { erro: 'Falha ao inserir no banco' })
        return responderJSON(res, 201, linhas[0])
    }

    // POST /api/editarCategorias -> altera a descrição de uma categoria existente
    if (urlLimpa === '/api/editarCategorias' && req.method === 'POST') {
        let corpo
        try { corpo = await lerCorpo(req) }
        catch { return responderJSON(res, 400, { erro: 'JSON inválido' }) }

        const id = corpo.id_categoria
        const descricao = (corpo.descricao || '').trim()
        if (!id) return responderJSON(res, 400, { erro: 'Informe o ID' })
        if (!descricao) return responderJSON(res, 400, { erro: 'Informe a descrição' })

        const linhas = await executarQueryNeon(
            'UPDATE categorias SET descricao = $1 WHERE id_categoria = $2 RETURNING *',
            [descricao, id]
        )
        if (linhas === null) return responderJSON(res, 500, { erro: 'Falha ao atualizar no banco' })
        if (linhas.length === 0) return responderJSON(res, 404, { erro: 'Categoria não encontrada' })
        return responderJSON(res, 200, linhas[0])
    }

    // POST /api/excluirCategorias -> exclui uma categoria pelo ID
    if (urlLimpa === '/api/excluirCategorias' && req.method === 'POST') {
        let corpo
        try { corpo = await lerCorpo(req) }
        catch { return responderJSON(res, 400, { erro: 'JSON inválido' }) }

        const id = corpo.id_categoria
        if (!id) return responderJSON(res, 400, { erro: 'Informe o ID' })

        const linhas = await executarQueryNeon(
            'DELETE FROM categorias WHERE id_categoria = $1 RETURNING *',
            [id]
        )
        if (linhas === null) return responderJSON(res, 500, { erro: 'Falha ao deletar no banco' })
        if (linhas.length === 0) return responderJSON(res, 404, { erro: 'Categoria não encontrada' })
        return responderJSON(res, 200, linhas[0])
    }

    // Arquivos estáticos da página
    const rota = arquivos[urlLimpa]
    if (rota) {
        return servirArquivo(res, rota)
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('Página não encontrada')
}

const servidor = http.createServer(tratarRequisicao)

if (require.main === module) {
    servidor.listen(PORTA, () => {
        console.log(`Loja do Zé rodando em http://localhost:${PORTA}`)
    })
}

module.exports = tratarRequisicao
