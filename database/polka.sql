--
-- PostgreSQL database dump
--

\restrict ATkqVT0BFJ2pyoRgH8VZAnyFdxSaXC2QrJNLMRWFg3tFlP60AxbTKQCCVR38e7Y

-- Dumped from database version 18.7
-- Dumped by pg_dump version 18.7

-- Started on 2026-12-20 11:50:37 +08

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- TOC entry 873 (class 1247 OID 24700)
-- Name: enum_friendships_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.enum_friendships_status AS ENUM (
    'pending',
    'accepted',
    'rejected'
);


--
-- TOC entry 867 (class 1247 OID 24670)
-- Name: enum_items_item_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.enum_items_item_type AS ENUM (
    'book',
    'movie'
);


--
-- TOC entry 879 (class 1247 OID 24730)
-- Name: enum_loans_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.enum_loans_status AS ENUM (
    'pending',
    'confirmed',
    'awaiting_response',
    'active',
    'returned',
    'rejected',
    'cancelled'
);


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- TOC entry 222 (class 1259 OID 24659)
-- Name: categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.categories (
    id integer NOT NULL,
    name character varying(100) NOT NULL
);


--
-- TOC entry 221 (class 1259 OID 24658)
-- Name: categories_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.categories_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 3546 (class 0 OID 0)
-- Dependencies: 221
-- Name: categories_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.categories_id_seq OWNED BY public.categories.id;


--
-- TOC entry 226 (class 1259 OID 24708)
-- Name: friendships; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.friendships (
    id integer NOT NULL,
    sender_id integer NOT NULL,
    receiver_id integer NOT NULL,
    status public.enum_friendships_status DEFAULT 'pending'::public.enum_friendships_status NOT NULL
);


--
-- TOC entry 225 (class 1259 OID 24707)
-- Name: friendships_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.friendships_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 3547 (class 0 OID 0)
-- Dependencies: 225
-- Name: friendships_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.friendships_id_seq OWNED BY public.friendships.id;


--
-- TOC entry 224 (class 1259 OID 24676)
-- Name: items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.items (
    id integer NOT NULL,
    owner_id integer NOT NULL,
    category_id integer NOT NULL,
    title character varying(200) NOT NULL,
    item_type public.enum_items_item_type NOT NULL,
    total_quantity integer NOT NULL,
    cover_path character varying(255) NOT NULL,
    year smallint,
    archived_at timestamp with time zone
);


--
-- TOC entry 223 (class 1259 OID 24675)
-- Name: items_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.items_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 3548 (class 0 OID 0)
-- Dependencies: 223
-- Name: items_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.items_id_seq OWNED BY public.items.id;


--
-- TOC entry 228 (class 1259 OID 24746)
-- Name: loans; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.loans (
    id integer NOT NULL,
    borrower_id integer NOT NULL,
    item_id integer NOT NULL,
    issued_at date NOT NULL,
    due_at date NOT NULL,
    returned_at date,
    status public.enum_loans_status DEFAULT 'pending'::public.enum_loans_status NOT NULL,
    confirmed_at timestamp with time zone,
    response_deadline_at timestamp with time zone
);


--
-- TOC entry 227 (class 1259 OID 24745)
-- Name: loans_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.loans_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 3549 (class 0 OID 0)
-- Dependencies: 227
-- Name: loans_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.loans_id_seq OWNED BY public.loans.id;


--
-- TOC entry 220 (class 1259 OID 24644)
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id integer NOT NULL,
    full_name character varying(100) NOT NULL,
    password character varying(255) NOT NULL,
    email character varying(150) NOT NULL,
    avatar_path character varying(255)
);


--
-- TOC entry 219 (class 1259 OID 24643)
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 3550 (class 0 OID 0)
-- Dependencies: 219
-- Name: users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;


--
-- TOC entry 3358 (class 2604 OID 24662)
-- Name: categories id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories ALTER COLUMN id SET DEFAULT nextval('public.categories_id_seq'::regclass);


--
-- TOC entry 3360 (class 2604 OID 24711)
-- Name: friendships id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.friendships ALTER COLUMN id SET DEFAULT nextval('public.friendships_id_seq'::regclass);


--
-- TOC entry 3359 (class 2604 OID 24679)
-- Name: items id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.items ALTER COLUMN id SET DEFAULT nextval('public.items_id_seq'::regclass);


--
-- TOC entry 3362 (class 2604 OID 24749)
-- Name: loans id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.loans ALTER COLUMN id SET DEFAULT nextval('public.loans_id_seq'::regclass);


--
-- TOC entry 3357 (class 2604 OID 24647)
-- Name: users id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);


--
-- TOC entry 3534 (class 0 OID 24659)
-- Dependencies: 222
-- Data for Name: categories; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.categories (id, name) FROM stdin;
1	Фантастика
2	Фэнтези
3	Детектив
4	Триллер
5	Драма
6	Комедия
7	Приключения
8	Документальные
\.


--
-- TOC entry 3538 (class 0 OID 24708)
-- Dependencies: 226
-- Data for Name: friendships; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.friendships (id, sender_id, receiver_id, status) FROM stdin;
5	7	8	accepted
6	9	8	accepted
\.


--
-- TOC entry 3536 (class 0 OID 24676)
-- Dependencies: 224
-- Data for Name: items; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.items (id, owner_id, category_id, title, item_type, total_quantity, cover_path, year, archived_at) FROM stdin;
1	4	3	Хоббит — исправленное название	book	2	/uploads/covers/71e04753-4bfd-4af1-ad8e-c24268e24c48.jpg	2001	2026-12-20 01:49:21.07+08
2	8	1	Гарик	book	1	/uploads/covers/2d65a1d7-2c4f-4a82-b7da-7e57dce45d24.png	1987	2026-12-20 08:00:11.045+08
4	7	1	123	book	1	/uploads/covers/6f30e006-a38e-4465-a3c5-702e19ca0657.jpg	2000	\N
5	7	8	321	book	1	/uploads/covers/ad5d4396-1b50-4cff-a5f5-b82a0b69da2c.jpg	2222	\N
6	7	7	Ogo	book	3	/uploads/covers/62b0ae1b-b239-47ea-83fb-c5f7322094e0.jpg	\N	\N
8	8	2	Хроники горы	book	1	/uploads/covers/5227742d-7a86-4a6b-8a44-57769bd6f83b.jpg	\N	\N
7	8	8	Туманный перевал	book	4	/uploads/covers/e64e1b12-964d-4526-9273-e9361e755cfc.jpg	\N	\N
3	8	7	Медузы в аквариуме	movie	13	/uploads/covers/44ef506e-d255-4da0-8790-38478b57bc6f.jpg	\N	\N
10	9	4	Пшеничное поле	movie	2	/uploads/covers/439c766c-96c7-4403-ad5a-743a7dddc61e.jpg	\N	\N
9	8	6	Котик с гирляндой	movie	1	/uploads/covers/ec45491d-255a-4c82-b629-7442f3217a4b.jpg	2026	\N
\.


--
-- TOC entry 3540 (class 0 OID 24746)
-- Dependencies: 228
-- Data for Name: loans; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.loans (id, borrower_id, item_id, issued_at, due_at, returned_at, status, confirmed_at, response_deadline_at) FROM stdin;
1	5	1	2026-12-23	2026-12-26	\N	cancelled	2026-12-20 01:49:20.867+08	\N
3	5	1	2026-12-23	2026-12-26	\N	cancelled	\N	\N
2	6	1	2026-12-23	2026-12-26	\N	cancelled	2026-12-20 01:49:20.938+08	\N
5	8	5	2026-12-23	2026-12-31	\N	rejected	\N	\N
4	7	8	2026-12-22	2026-12-26	\N	cancelled	2026-12-20 08:59:08.537+08	\N
6	9	9	2026-12-21	2026-12-23	\N	rejected	\N	\N
7	9	9	2026-12-21	2026-12-23	\N	confirmed	2026-12-20 10:16:24.734+08	\N
8	9	9	2026-12-21	2026-12-23	\N	rejected	\N	\N
9	7	9	2026-12-22	2026-12-23	\N	rejected	\N	\N
\.


--
-- TOC entry 3532 (class 0 OID 24644)
-- Dependencies: 220
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.users (id, full_name, password, email, avatar_path) FROM stdin;
4	Владелец полки	$2b$12$Mp6WLWdYpGKk9YZW1r0HZek7m/ben0MQUY7dOLeAttew3Xyd3hb9C	owner.demo@example.com	\N
5	Валера Тестовый	$2b$12$ZB/rdmK0Bowiukdp0tlxS.cmllp2mSxXYeNlTNUi1CXJeFK913KW2	valera.demo@example.com	\N
6	Вова Тестовый	$2b$12$wH.yM0i/uIQo.lOprhv2l.BPTwnxhci2Je9peruHu.AcpjneSZeMK	vova.demo@example.com	\N
7	Тестовый пользователь	$2b$12$dlhslWJwgKjXIX49G6tk9.tFAD4TE624adOjo11fIVdKkSELAAGYO	test@example.com	\N
8	123	$2b$12$X7L1niIhXh1DdEVs4HI1MeyP3CAx1BsYNUvbsf9xx9klFS5/k4oqC	123@gmail.com	\N
9	Имя Именное	$2b$12$zz14uRnSefHfGgTguCXsmu7BJe7HzgWMLOHXzygV2NhV6aUAb.Zje	name@gmail.com	\N
\.


--
-- TOC entry 3551 (class 0 OID 0)
-- Dependencies: 221
-- Name: categories_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.categories_id_seq', 8, true);


--
-- TOC entry 3552 (class 0 OID 0)
-- Dependencies: 225
-- Name: friendships_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.friendships_id_seq', 6, true);


--
-- TOC entry 3553 (class 0 OID 0)
-- Dependencies: 223
-- Name: items_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.items_id_seq', 10, true);


--
-- TOC entry 3554 (class 0 OID 0)
-- Dependencies: 227
-- Name: loans_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.loans_id_seq', 9, true);


--
-- TOC entry 3555 (class 0 OID 0)
-- Dependencies: 219
-- Name: users_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.users_id_seq', 9, true);


--
-- TOC entry 3369 (class 2606 OID 24668)
-- Name: categories categories_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_name_key UNIQUE (name);


--
-- TOC entry 3371 (class 2606 OID 24666)
-- Name: categories categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_pkey PRIMARY KEY (id);


--
-- TOC entry 3375 (class 2606 OID 24718)
-- Name: friendships friendships_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.friendships
    ADD CONSTRAINT friendships_pkey PRIMARY KEY (id);


--
-- TOC entry 3373 (class 2606 OID 24688)
-- Name: items items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.items
    ADD CONSTRAINT items_pkey PRIMARY KEY (id);


--
-- TOC entry 3377 (class 2606 OID 24758)
-- Name: loans loans_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.loans
    ADD CONSTRAINT loans_pkey PRIMARY KEY (id);


--
-- TOC entry 3365 (class 2606 OID 24657)
-- Name: users users_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- TOC entry 3367 (class 2606 OID 24655)
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- TOC entry 3380 (class 2606 OID 24724)
-- Name: friendships friendships_receiver_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.friendships
    ADD CONSTRAINT friendships_receiver_id_fkey FOREIGN KEY (receiver_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 3381 (class 2606 OID 24719)
-- Name: friendships friendships_sender_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.friendships
    ADD CONSTRAINT friendships_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 3378 (class 2606 OID 24694)
-- Name: items items_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.items
    ADD CONSTRAINT items_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 3379 (class 2606 OID 24689)
-- Name: items items_owner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.items
    ADD CONSTRAINT items_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 3382 (class 2606 OID 24759)
-- Name: loans loans_borrower_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.loans
    ADD CONSTRAINT loans_borrower_id_fkey FOREIGN KEY (borrower_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 3383 (class 2606 OID 24764)
-- Name: loans loans_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.loans
    ADD CONSTRAINT loans_item_id_fkey FOREIGN KEY (item_id) REFERENCES public.items(id) ON UPDATE CASCADE ON DELETE RESTRICT;


-- Completed on 2026-12-20 11:50:37 +08

--
-- PostgreSQL database dump complete
--

\unrestrict ATkqVT0BFJ2pyoRgH8VZAnyFdxSaXC2QrJNLMRWFg3tFlP60AxbTKQCCVR38e7Y

