"""As mensagens da API em inglês, para quem usa a interface em inglês.

O português é a língua da API: as mensagens nascem nele, espalhadas pelos services
e schemas. O front manda `Accept-Language` com a língua da interface (pt ou en);
o middleware `LinguaDoPedido` guarda a língua do pedido num ContextVar e `t()`
troca o texto pela versão em inglês quando o pedido é em inglês. Texto sem
tradução sai como veio: uma mensagem nova em português nunca quebra nada, só
aparece em português até entrar aqui (tests/test_i18n.py confere as conhecidas).

Onde passa por `t()`:
- o `detail` de toda HTTPException (`erro_http`, registrado em main.py);
- o `msg` dos erros de validação (app/erros.py);
- os textos que vão no corpo de respostas de sucesso: o `motivo` da renga e da
  conversa, o aviso de forma da oficina e os rótulos das escolas, formas e épocas.

Os poemas, nomes e bios nunca passam por aqui: são do usuário.
"""

import re
from collections.abc import Callable
from contextvars import ContextVar

from fastapi import Request
from fastapi.exception_handlers import http_exception_handler
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.types import ASGIApp, Receive, Scope, Send

LINGUAS = ("pt", "en")
LINGUA_PADRAO = "pt"

_lingua: ContextVar[str] = ContextVar("lingua", default=LINGUA_PADRAO)


def lingua_do_cabecalho(cabecalho: str | None) -> str:
    """"en-US,en;q=0.9,pt;q=0.8" → "en": a primeira língua que o Verso tem, pela
    preferência (q). Sem nenhuma, o português. A mesma regra de frontend/lib/lingua.ts."""
    if not cabecalho:
        return LINGUA_PADRAO
    pedidas = []
    for ordem, parte in enumerate(cabecalho.split(",")):
        codigo, *params = parte.strip().split(";")
        q = 1.0
        for p in params:
            p = p.strip()
            if p.startswith("q="):
                try:
                    q = float(p[2:])
                except ValueError:
                    q = 0.0
        codigo = codigo.split("-")[0].strip().lower()
        if codigo and q > 0:
            pedidas.append((-q, ordem, codigo))
    for _, _, codigo in sorted(pedidas):
        if codigo in LINGUAS:
            return codigo
    return LINGUA_PADRAO


def lingua() -> str:
    return _lingua.get()


class LinguaDoPedido:
    """Middleware ASGI: a língua do `Accept-Language` vale durante o pedido todo
    (inclusive nos endpoints síncronos, que o Starlette roda com o mesmo contexto)."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        cabecalho = next((v for k, v in scope["headers"] if k == b"accept-language"), None)
        token = _lingua.set(lingua_do_cabecalho(cabecalho.decode("latin-1") if cabecalho else None))
        try:
            await self.app(scope, receive, send)
        finally:
            _lingua.reset(token)


# ---- As traduções -------------------------------------------------------------

# Texto exato → inglês.
EN: dict[str, str] = {
    # Erros dos routers e services
    "não autenticado": "not authenticated",
    "usuário ou senha inválidos": "invalid username or password",
    "username já existe": "username already taken",
    "usuário não encontrado": "user not found",
    "poema não encontrado": "poem not found",
    "renga não encontrada": "renga not found",
    "antologia não encontrada": "anthology not found",
    "comentário não encontrado": "comment not found",
    "comentário pai não encontrado": "parent comment not found",
    "conversa não encontrada": "conversation not found",
    "rascunho não encontrado": "draft not found",
    "cursor inválido": "invalid cursor",
    "dado inválido": "invalid data",
    "Erro interno do servidor.": "Internal server error.",
    "não dá para seguir a si mesmo": "you can't follow yourself",
    "não dá para bloquear a si mesmo": "you can't block yourself",
    "não dá para mandar mensagem para você mesmo": "you can't send a message to yourself",
    "você bloqueou esta pessoa; desbloqueie para interagir": "you blocked this person; unblock them to interact",
    "só o autor pode apagar o poema": "only the author can delete the poem",
    "só o autor pode apagar o comentário": "only the author can delete the comment",
    "só o dono pode alterar a antologia": "only the owner can change the anthology",
    "peça post_id ou renga_id, não os dois": "send post_id or renga_id, not both",
    "o verso inicial não pode vir depois do verso final": "the first line can't come after the last line",
    "o trecho precisa começar e terminar num verso, não numa linha em branco": (
        "the excerpt must start and end on a line of verse, not on a blank line"
    ),
    "use `antes` ou `depois`, não os dois": "use `antes` or `depois`, not both",
    "você mandou muitas mensagens em pouco tempo; espere um minuto": (
        "you sent too many messages in a short time; wait a minute"
    ),
    "só um pedido pode ser recusado": "only a request can be declined",
    "consagrados não mandam mensagens": "classic poets don't send messages",
    "consagrados não recebem mensagens: são contas sem login": (
        "classic poets don't receive messages: their accounts have no login"
    ),
    "nenhum poema de consagrado ainda": "no classic poems yet",
    "só quem criou a renga pode encerrá-la": "only the renga's creator can close it",
    "só quem criou a renga pode convidar": "only the renga's creator can invite",
    "a renga é aberta: qualquer pessoa já pode escrever": "the renga is open: anyone can already write",
    "a renga está fechada: não aceita mais estrofes": "the renga is closed: it takes no more stanzas",
    "só os convidados escrevem nesta renga": "only invited poets write in this renga",
    "não é a sua vez: ninguém escreve duas estrofes seguidas": "it's not your turn: no one writes two stanzas in a row",
    "outra pessoa acrescentou uma estrofe agora; recarregue a renga": (
        "someone else just added a stanza; reload the renga"
    ),
    "o poema já está nessa língua": "the poem is already in that language",
    "tradução indisponível no momento": "translation unavailable right now",
    "não foi possível traduzir este poema; tente de novo mais tarde": (
        "couldn't translate this poem; try again later"
    ),
    "limite de traduções atingido, tente mais tarde": "translation limit reached, try again later",
    # Validadores dos schemas
    "a antologia precisa de um nome": "the anthology needs a name",
    "publica deve ser true ou false": "publica must be true or false",
    "o comentário não pode ficar vazio": "the comment can't be empty",
    "o texto não pode ter o caractere nulo (\\0)": "the text can't contain the null character (\\0)",
    "idioma deve ser um código ISO 639-1 de duas letras em minúsculas, como pt ou en": (
        "idioma must be a two-letter lowercase ISO 639-1 code, like pt or en"
    ),
    "a mensagem leva um poema ou uma renga, não os dois": "a message carries a poem or a renga, not both",
    "a mensagem não pode ficar vazia": "the message can't be empty",
    "o poema não pode ficar vazio": "the poem can't be empty",
    "o poema cita um poema ou uma renga, não os dois": "a poem quotes a poem or a renga, not both",
    "o estado (UF) só vale com o país BR": "the state (UF) only applies to country BR",
    "a estrofe não pode ficar vazia": "the stanza can't be empty",
    "a renga precisa de um título": "the renga needs a title",
    "convidados só valem no modo convidados": "invited poets only apply in invite mode",
    "avatar_url deve ser vazia ou uma URL http(s) válida": "avatar_url must be empty or a valid http(s) URL",
    # Erros do pydantic (app/erros.py)
    "campo obrigatório": "required field",
    "campo não permitido": "field not allowed",
    "precisa ser texto": "must be text",
    "precisa ser um número inteiro": "must be an integer",
    "precisa ser um número": "must be a number",
    "precisa ser verdadeiro ou falso": "must be true or false",
    "precisa ser uma lista": "must be a list",
    "precisa ser um objeto": "must be an object",
    "JSON inválido": "invalid JSON",
    "formato inválido": "invalid format",
    "valor fora das opções permitidas": "value not among the allowed options",
    # Rótulos das formas (schemas/post.py)
    "soneto": "sonnet",
    "haicai": "haiku",
    "trova": "trova",
    "quadra": "quatrain",
    "cordel": "cordel",
    "verso livre": "free verse",
    "prosa poética": "prose poetry",
    "outro": "other",
    # Escolas (schemas/escola.py)
    "antiguidade clássica": "classical antiquity",
    "medieval e trovadorismo": "medieval and troubadour",
    "renascimento e classicismo": "renaissance and classicism",
    "barroco": "baroque",
    "arcadismo e neoclassicismo": "arcadianism and neoclassicism",
    "romantismo": "romanticism",
    "vitorianos e pré-rafaelitas": "victorians and pre-raphaelites",
    "realismo": "realism",
    "parnasianismo": "parnassianism",
    "simbolismo": "symbolism",
    "decadentismo e esteticismo": "decadence and aestheticism",
    "modernismo hispânico": "hispanic modernismo",
    "pré-modernismo": "pre-modernism",
    "poesia de guerra e georgiana": "war and georgian poetry",
    "modernismo e vanguardas": "modernism and the avant-garde",
    "poesia popular e cordel": "folk poetry and cordel",
    "clássica oriental": "classical east asian",
    "clássica árabe e persa": "classical arabic and persian",
    # Épocas do acervo (services/acervo.py)
    "Antiguidade": "Antiquity",
    "Idade Média": "Middle Ages",
    "Século XVI": "16th century",
    "Século XVII": "17th century",
    "Século XVIII": "18th century",
    "Século XIX": "19th century",
    "Século XX": "20th century",
}

_ALVOS = {"poema": "poem", "renga": "renga"}
_ROTULOS_DOS_CAMPOS = {"o nome": "the name", "a bio": "the bio", "a avatar_url": "the avatar_url"}


def _lista(texto: str) -> str:
    """"5, 7 e 5" → "5, 7 and 5"."""
    return re.sub(r" e (\S+)$", r" and \1", texto)


# Texto com partes variáveis (f-strings): o padrão em português e o inglês, montado
# com os grupos capturados.
PADROES: list[tuple[re.Pattern[str], Callable[[re.Match[str]], str]]] = [
    (re.compile(p), f)
    for p, f in [
        (r"você não pode mandar mensagem para @(\S+)", lambda m: f"you can't message @{m[1]}"),
        (
            r"você bloqueou @(\S+); desbloqueie para mandar mensagem",
            lambda m: f"you blocked @{m[1]}; unblock them to send messages",
        ),
        (
            r"Você bloqueou @(\S+)\. Desbloqueie para mandar mensagem\.",
            lambda m: f"You blocked @{m[1]}. Unblock them to send messages.",
        ),
        (r"Você não pode mandar mensagem para @(\S+)\.", lambda m: f"You can't send messages to @{m[1]}."),
        (r"usuário não encontrado: (.+)", lambda m: f"user not found: {m[1]}"),
        (
            r"consagrados não podem ser convidados \(não têm login\): (.+)",
            lambda m: f"classic poets can't be invited (they have no login): {m[1]}",
        ),
        (
            r"não dá para convidar quem tem bloqueio com você: (.+)",
            lambda m: f"you can't invite people with a block between you: {m[1]}",
        ),
        (
            r"só comentários direto no (poema|renga) citam versos; a resposta herda o trecho do pai",
            lambda m: f"only top-level comments on the {_ALVOS[m[1]]} quote lines; a reply inherits its parent's excerpt",
        ),
        (
            r"o (poema|renga) tem (\d+) linhas; a âncora conta as linhas de 1 a (\d+)",
            lambda m: f"the {_ALVOS[m[1]]} has {m[2]} lines; the anchor counts lines from 1 to {m[3]}",
        ),
        (
            r"a senha precisa ter pelo menos (\d+) caracteres",
            lambda m: f"the password must have at least {m[1]} characters",
        ),
        (
            r"a senha pode ter no máximo (\d+) caracteres \((\d+) bytes; acentos e emojis ocupam mais de um\)",
            lambda m: f"the password can have at most {m[1]} characters ({m[2]} bytes; accents and emoji take more than one)",
        ),
        (r"a mensagem tem até (\d+) caracteres", lambda m: f"a message has up to {m[1]} characters"),
        (
            r"o username precisa ter de (\d+) a (\d+) caracteres: letras minúsculas, números ou _",
            lambda m: f"the username must have {m[1]} to {m[2]} characters: lowercase letters, numbers or _",
        ),
        (
            r'o username "(.+)" é reservado pelo Verso; escolha outro',
            lambda m: f'the username "{m[1]}" is reserved by Verso; choose another',
        ),
        (
            r"o nome é obrigatório e tem até (\d+) caracteres",
            lambda m: f"the name is required and has up to {m[1]} characters",
        ),
        (r"a bio tem até (\d+) caracteres", lambda m: f"the bio has up to {m[1]} characters"),
        (r"a avatar_url tem até (\d+) caracteres", lambda m: f"the avatar_url has up to {m[1]} characters"),
        (r"(o nome|a bio|a avatar_url) não pode ser null", lambda m: f"{_ROTULOS_DOS_CAMPOS[m[1]]} can't be null"),
        (r"escola inválida (.+): use uma de (.+)", lambda m: f"invalid school {m[1]}: use one of {m[2]}"),
        (r"forma deve ser uma de: (.+)", lambda m: f"forma must be one of: {m[1]}"),
        (r"forma inválida (.+): use uma de (.+)", lambda m: f"invalid form {m[1]}: use one of {m[2]}"),
        (
            r"estado inválido (.+): use a sigla da UF, como PB",
            lambda m: f"invalid state {m[1]}: use the UF code, like PB",
        ),
        (
            r"país inválido (.+): use o código ISO 3166-1 de 2 letras, como BR",
            lambda m: f"invalid country {m[1]}: use the 2-letter ISO 3166-1 code, like BR",
        ),
        (r"precisa ter pelo menos (\d+) caracteres", lambda m: f"must have at least {m[1]} characters"),
        (r"pode ter no máximo (\d+) caracteres", lambda m: f"can have at most {m[1]} characters"),
        (r"precisa ter pelo menos (\d+) itens", lambda m: f"must have at least {m[1]} items"),
        (r"pode ter no máximo (\d+) itens", lambda m: f"can have at most {m[1]} items"),
        (r"precisa ser maior que (.+)", lambda m: f"must be greater than {m[1]}"),
        (r"precisa ser maior ou igual a (.+)", lambda m: f"must be greater than or equal to {m[1]}"),
        (r"precisa ser menor que (.+)", lambda m: f"must be less than {m[1]}"),
        (r"precisa ser menor ou igual a (.+)", lambda m: f"must be less than or equal to {m[1]}"),
        # Aviso de forma da oficina (core/metrica.py)
        (
            r"Um soneto costuma ter (\d+) versos; este tem (\d+)\.",
            lambda m: f"A sonnet usually has {m[1]} lines; this one has {m[2]}.",
        ),
        (
            r"Um haicai costuma ter (\d+) versos; este tem (\d+)\.",
            lambda m: f"A haiku usually has {m[1]} lines; this one has {m[2]}.",
        ),
        (
            r"Um haicai costuma ter (.+) sílabas poéticas; este tem (.+)\.",
            lambda m: f"A haiku usually has {_lista(m[1])} poetic syllables; this one has {_lista(m[2])}.",
        ),
    ]
]


def em_ingles(texto: str) -> str:
    """A versão em inglês do texto; o próprio texto se não houver."""
    if texto in EN:
        return EN[texto]
    for padrao, montar in PADROES:
        achou = padrao.fullmatch(texto)
        if achou:
            return montar(achou)
    return texto


def t(texto: str) -> str:
    """O texto na língua do pedido."""
    return em_ingles(texto) if lingua() == "en" else texto


def t_opcional(texto: str | None) -> str | None:
    return None if texto is None else t(texto)


async def erro_http(request: Request, exc: StarletteHTTPException):
    """O handler padrão do FastAPI, com o `detail` em texto na língua do pedido."""
    if isinstance(exc.detail, str):
        exc = StarletteHTTPException(exc.status_code, detail=t(exc.detail), headers=exc.headers)
    return await http_exception_handler(request, exc)
