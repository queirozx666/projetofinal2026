require('dotenv').config({ quiet: true })

async function executarQueryNeon(querySQL, parametros = []) {
    const DATABASE_URL = process.env.DATABASE_URL

    if (!DATABASE_URL) {
        console.error('Erro: DATABASE_URL não está configurada nas variáveis de ambiente.')
        return null
    }

    let neonHttpEndpoint
    try {
        const host = new URL(DATABASE_URL).host
        neonHttpEndpoint = `https://${host}/sql`
    } catch (erro) {
        console.error('Erro: DATABASE_URL inválida:', erro.message)
        return null
    }

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 8000)

    try {
        const resposta = await fetch(neonHttpEndpoint, {
            method: 'POST',
            headers: {
                'Neon-Connection-String': DATABASE_URL,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                query: querySQL,
                params: parametros
            }),
            signal: controller.signal
        })

        clearTimeout(timeout)

        if (!resposta.ok) {
            const erroTexto = await resposta.text()
            throw new Error(`Erro HTTP ${resposta.status}: ${erroTexto}`)
        }

        const dados = await resposta.json()
        return dados.rows
    } catch (error) {
        clearTimeout(timeout)
        console.error('Falha ao se comunicar com o banco de dados:', error.message)
        return null
    }
}

module.exports = { executarQueryNeon }
