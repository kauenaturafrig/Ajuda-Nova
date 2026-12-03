ALTER TABLE "noticias"
ADD COLUMN "imagens" JSONB NOT NULL DEFAULT '[]'::jsonb;

UPDATE "noticias"
SET "imagens" = jsonb_build_array("imagem")
WHERE "imagem" IS NOT NULL;

ALTER TABLE "recados"
ADD COLUMN "imagens" JSONB NOT NULL DEFAULT '[]'::jsonb;

UPDATE "recados"
SET "imagens" = jsonb_build_array("imagem")
WHERE "imagem" IS NOT NULL;

ALTER TABLE "solicitacoes_gerenciamento"
ADD COLUMN "imagens" JSONB,
ADD COLUMN "imagensNovas" JSONB;
