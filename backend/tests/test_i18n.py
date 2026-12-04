"""Mensagens da API em inglês com Accept-Language: en (app/i18n.py)."""

import pytest

from app.core.metrica import SILABAS_DO_HAICAI
from app.i18n import EN, em_ingles, lingua_do_cabecalho
from app.schemas.escola import ESCOLAS
from app.schemas.post import ROTULOS_DAS_FORMAS
from app.services import bloqueios, rengas, traducao
from app.services.acervo import FAIXAS_DE_EPOCA
from app.services.users import USERNAME_EXISTE

EM_INGLES = {"Accept-Language": "en-US,en;q=0.9"}
SENHA = "senha-forte-123"


@pytest.mark.parametrize(
    ("cabecalho", "lingua"),
    [
        (None, "pt"),
        ("", "pt"),
        ("pt-BR,pt;q=0.9,en;q=0.8", "pt"),
        ("en-US,en;q=0.9", "en"),
        ("fr-FR,fr;q=0.9,en;q=0.5", "en"),
        ("de-DE,de;q=0.9", "pt"),
        ("pt;q=0.2,en;q=0.8", "en"),
        ("en;q=0", "pt"),
    ],
)
def test_lingua_do_cabecalho(cabecalho, lingua):
    assert lingua_do_cabecalho(cabecalho) == lingua


def test_sem_accept_language_a_api_continua_em_portugues(client, como):
    r = client.get("/usuarios/ninguem", headers=como("ana"))
    assert r.status_code == 404
    assert r.json()["detail"] == "usuário não encontrado"


def test_detail_da_http_exception_em_ingles(client, como):
    r = client.get("/usuarios/ninguem", headers={**como("ana"), **EM_INGLES})
    assert r.status_code == 404
    assert r.json()["detail"] == "user not found"


def test_validacao_em_ingles(client):
    r = client.post("/auth/registro", json={"username": "ana"}, headers=EM_INGLES)
    assert r.status_code == 422
    msgs = {erro["loc"][-1]: erro["msg"] for erro in r.json()["detail"]}
    assert msgs == {"name": "required field", "password": "required field"}


def test_mensagem_com_parte_variavel_em_ingles(client):
    r = client.post(
        "/auth/registro", json={"username": "feed", "name": "Ana", "password": SENHA}, headers=EM_INGLES
    )
    assert r.json()["detail"][0]["msg"] == 'the username "feed" is reserved by Verso; choose another'


def test_rotulos_das_opcoes_em_ingles_e_cache_por_lingua(client, como):
    r = client.get("/preferencias/opcoes", headers={**como("ana"), **EM_INGLES})
    assert r.status_code == 200
    escolas = {o["codigo"]: o["rotulo"] for o in r.json()["escolas"]}
    formas = {o["codigo"]: o["rotulo"] for o in r.json()["formas_com_rotulo"]}
    assert escolas["romantismo"] == "romanticism"
    assert formas["soneto"] == "sonnet"
    assert "Accept-Language" in r.headers["vary"]
    em_portugues = client.get("/preferencias/opcoes", headers=como("ana")).json()
    assert {o["codigo"]: o["rotulo"] for o in em_portugues["escolas"]}["romantismo"] == "romantismo"


def test_aviso_da_oficina_em_ingles(client):
    r = client.post(
        "/oficina/analise", json={"texto": "um verso só", "forma": "soneto"}, headers=EM_INGLES
    )
    assert r.status_code == 200
    assert r.json()["aviso"] == "A sonnet usually has 14 lines; this one has 1."


def test_aviso_de_haicai_com_lista_de_silabas():
    pt = "Um haicai costuma ter 5, 7 e 5 sílabas poéticas; este tem 4, 7 e 6."
    assert em_ingles(pt) == "A haiku usually has 5, 7 and 5 poetic syllables; this one has 4, 7 and 6."
    assert SILABAS_DO_HAICAI == (5, 7, 5)


@pytest.mark.parametrize(
    "texto",
    [
        *ESCOLAS.values(),
        *ROTULOS_DAS_FORMAS.values(),
        *(faixa.rotulo for faixa in FAIXAS_DE_EPOCA),
        USERNAME_EXISTE,
        bloqueios.MSG_BLOQUEEI,
        rengas.MSG_FECHADA,
        rengas.MSG_NAO_CONVIDADO,
        rengas.MSG_NAO_E_A_VEZ,
        rengas.MSG_CORRIDA,
        traducao.INDISPONIVEL,
        traducao.FALHOU,
        traducao.LIMITE_ATINGIDO,
    ],
)
def test_textos_conhecidos_tem_ingles(texto):
    assert texto in EN


def test_sem_login_o_401_tambem_vem_em_ingles(client):
    r = client.get("/usuarios/ninguem", headers=EM_INGLES)
    assert r.status_code == 401
    assert r.json()["detail"] == "not authenticated"


def test_texto_sem_traducao_sai_como_veio():
    assert em_ingles("uma frase nova") == "uma frase nova"
