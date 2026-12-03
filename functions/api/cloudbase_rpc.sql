-- CloudBase PostgreSQL RPC adapter for Text Christmas Tree.
-- Run this file once in the CloudBase PostgreSQL SQL editor after schema.sql.
-- All business operations are executed as one SECURITY DEFINER function. The
-- function explicitly accepts only the backend service_role API key.

CREATE OR REPLACE FUNCTION public.tree_api(
  p_action text,
  p_payload jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_tree trees%ROWTYPE;
  v_wish wishes%ROWTYPE;
  v_count integer;
  v_branch_slot integer;
  v_result jsonb;
  v_bucket_key char(64);
  v_now timestamptz := NOW();
BEGIN
  IF COALESCE(NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') <> 'service_role' THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  CASE p_action
    WHEN 'health' THEN
      PERFORM 1;
      RETURN jsonb_build_object('status', 'healthy', 'database', 'connected');

    WHEN 'create_tree' THEN
      v_bucket_key := (p_payload ->> 'bucketKey')::char(64);
      INSERT INTO rate_limit_buckets (bucket_key, window_started_at, request_count)
      VALUES (v_bucket_key, v_now, 1)
      ON CONFLICT (bucket_key) DO UPDATE SET
        request_count = CASE
          WHEN rate_limit_buckets.window_started_at <= v_now - interval '1 hour' THEN 1
          ELSE rate_limit_buckets.request_count + 1
        END,
        window_started_at = CASE
          WHEN rate_limit_buckets.window_started_at <= v_now - interval '1 hour' THEN v_now
          ELSE rate_limit_buckets.window_started_at
        END
      RETURNING request_count INTO v_count;

      IF v_count > 5 THEN
        RETURN jsonb_build_object('error', 'RATE_LIMITED');
      END IF;

      INSERT INTO trees (
        public_id, title, mode, recipient_name, theme,
        owner_token_hash, reader_token_hash
      ) VALUES (
        p_payload ->> 'publicId',
        p_payload ->> 'title',
        p_payload ->> 'mode',
        NULLIF(p_payload ->> 'recipientName', ''),
        p_payload ->> 'theme',
        p_payload ->> 'ownerTokenHash',
        p_payload ->> 'readerTokenHash'
      )
      RETURNING * INTO v_tree;

      RETURN jsonb_build_object(
        'tree', jsonb_build_object(
          'id', v_tree.id,
          'publicId', v_tree.public_id,
          'title', v_tree.title,
          'mode', v_tree.mode,
          'recipientName', v_tree.recipient_name,
          'theme', v_tree.theme,
          'acceptingWishes', v_tree.accepting_wishes,
          'createdAt', v_tree.created_at
        )
      );

    WHEN 'get_tree' THEN
      SELECT * INTO v_tree FROM trees WHERE public_id = p_payload ->> 'publicId';
      IF NOT FOUND THEN
        RETURN jsonb_build_object('error', 'TREE_NOT_FOUND');
      END IF;

      SELECT COUNT(*)::integer,
        COALESCE(
          jsonb_agg(
            jsonb_build_object(
              'id', w.id,
              'branchSlot', w.branch_slot,
              'envelopeStyle', w.envelope_style
            ) ORDER BY w.branch_slot
          ),
          '[]'::jsonb
        )
      INTO v_count, v_result
      FROM wishes w
      WHERE w.tree_id = v_tree.id AND w.status = 'active';

      RETURN jsonb_build_object(
        'tree', jsonb_build_object(
          'id', v_tree.id,
          'publicId', v_tree.public_id,
          'title', v_tree.title,
          'mode', v_tree.mode,
          'recipientName', v_tree.recipient_name,
          'theme', v_tree.theme,
          'acceptingWishes', v_tree.accepting_wishes,
          'wishCount', v_count,
          'wishes', v_result,
          'createdAt', v_tree.created_at
        )
      );

    WHEN 'create_wish' THEN
      v_bucket_key := (p_payload ->> 'bucketKey')::char(64);
      INSERT INTO rate_limit_buckets (bucket_key, window_started_at, request_count)
      VALUES (v_bucket_key, v_now, 1)
      ON CONFLICT (bucket_key) DO UPDATE SET
        request_count = CASE
          WHEN rate_limit_buckets.window_started_at <= v_now - interval '10 minutes' THEN 1
          ELSE rate_limit_buckets.request_count + 1
        END,
        window_started_at = CASE
          WHEN rate_limit_buckets.window_started_at <= v_now - interval '10 minutes' THEN v_now
          ELSE rate_limit_buckets.window_started_at
        END
      RETURNING request_count INTO v_count;

      IF v_count > 5 THEN
        RETURN jsonb_build_object('error', 'RATE_LIMITED');
      END IF;

      SELECT * INTO v_tree
      FROM trees
      WHERE public_id = p_payload ->> 'publicId'
      FOR UPDATE;

      IF NOT FOUND THEN
        RETURN jsonb_build_object('error', 'TREE_NOT_FOUND');
      END IF;
      IF NOT v_tree.accepting_wishes THEN
        RETURN jsonb_build_object('error', 'WISHES_CLOSED');
      END IF;
      IF v_tree.next_branch_slot >= 24 THEN
        RETURN jsonb_build_object('error', 'TREE_FULL');
      END IF;

      v_branch_slot := v_tree.next_branch_slot;
      UPDATE trees
      SET next_branch_slot = next_branch_slot + 1, updated_at = v_now
      WHERE id = v_tree.id;

      INSERT INTO wishes (tree_id, sender_name, content, envelope_style, branch_slot)
      VALUES (
        v_tree.id,
        p_payload ->> 'senderName',
        p_payload ->> 'content',
        p_payload ->> 'envelopeStyle',
        v_branch_slot
      )
      RETURNING * INTO v_wish;

      RETURN jsonb_build_object(
        'wish', jsonb_build_object(
          'id', v_wish.id,
          'senderName', v_wish.sender_name,
          'envelopeStyle', v_wish.envelope_style,
          'branchSlot', v_wish.branch_slot,
          'createdAt', v_wish.created_at
        )
      );

    WHEN 'manage_tree' THEN
      SELECT * INTO v_tree FROM trees WHERE public_id = p_payload ->> 'publicId';
      IF NOT FOUND THEN
        RETURN jsonb_build_object('error', 'TREE_NOT_FOUND');
      END IF;
      IF v_tree.owner_token_hash::text <> (p_payload ->> 'tokenHash') THEN
        RETURN jsonb_build_object('error', 'MANAGER_AUTH_FAILED');
      END IF;

      SELECT COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'id', w.id,
            'senderName', w.sender_name,
            'envelopeStyle', w.envelope_style,
            'branchSlot', w.branch_slot,
            'isRead', w.is_read,
            'createdAt', w.created_at
          ) ORDER BY w.created_at DESC
        ),
        '[]'::jsonb
      )
      INTO v_result
      FROM wishes w
      WHERE w.tree_id = v_tree.id AND w.status = 'active';

      RETURN jsonb_build_object(
        'tree', jsonb_build_object(
          'id', v_tree.id,
          'publicId', v_tree.public_id,
          'title', v_tree.title,
          'mode', v_tree.mode,
          'recipientName', v_tree.recipient_name,
          'theme', v_tree.theme,
          'acceptingWishes', v_tree.accepting_wishes,
          'createdAt', v_tree.created_at
        ),
        'wishes', v_result
      );

    WHEN 'read_tree' THEN
      SELECT * INTO v_tree FROM trees WHERE public_id = p_payload ->> 'publicId';
      IF NOT FOUND THEN
        RETURN jsonb_build_object('error', 'TREE_NOT_FOUND');
      END IF;
      IF v_tree.reader_token_hash::text <> (p_payload ->> 'tokenHash') THEN
        RETURN jsonb_build_object('error', 'READER_AUTH_FAILED');
      END IF;

      SELECT COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'id', w.id,
            'senderName', w.sender_name,
            'content', w.content,
            'envelopeStyle', w.envelope_style,
            'branchSlot', w.branch_slot,
            'isRead', w.is_read,
            'createdAt', w.created_at
          ) ORDER BY w.branch_slot
        ),
        '[]'::jsonb
      )
      INTO v_result
      FROM wishes w
      WHERE w.tree_id = v_tree.id AND w.status = 'active';

      RETURN jsonb_build_object('wishes', v_result);

    WHEN 'mark_read' THEN
      SELECT * INTO v_tree FROM trees WHERE public_id = p_payload ->> 'publicId';
      IF NOT FOUND THEN
        RETURN jsonb_build_object('error', 'TREE_NOT_FOUND');
      END IF;
      IF v_tree.reader_token_hash::text <> (p_payload ->> 'tokenHash') THEN
        RETURN jsonb_build_object('error', 'READER_AUTH_FAILED');
      END IF;

      UPDATE wishes
      SET is_read = TRUE
      WHERE id = (p_payload ->> 'wishId')::uuid
        AND tree_id = v_tree.id
        AND status = 'active'
      RETURNING id INTO v_wish.id;

      IF NOT FOUND THEN
        RETURN jsonb_build_object('error', 'WISH_NOT_FOUND');
      END IF;
      RETURN jsonb_build_object('wishId', v_wish.id, 'isRead', TRUE);

    WHEN 'delete_wish' THEN
      SELECT * INTO v_tree FROM trees WHERE public_id = p_payload ->> 'publicId';
      IF NOT FOUND THEN
        RETURN jsonb_build_object('error', 'TREE_NOT_FOUND');
      END IF;
      IF v_tree.owner_token_hash::text <> (p_payload ->> 'tokenHash') THEN
        RETURN jsonb_build_object('error', 'MANAGER_AUTH_FAILED');
      END IF;

      UPDATE wishes
      SET status = 'deleted'
      WHERE id = (p_payload ->> 'wishId')::uuid
        AND tree_id = v_tree.id
        AND status = 'active'
      RETURNING id INTO v_wish.id;

      IF NOT FOUND THEN
        RETURN jsonb_build_object('error', 'WISH_NOT_FOUND');
      END IF;
      RETURN jsonb_build_object('wishId', v_wish.id, 'deleted', TRUE);

    WHEN 'update_settings' THEN
      SELECT * INTO v_tree FROM trees WHERE public_id = p_payload ->> 'publicId';
      IF NOT FOUND THEN
        RETURN jsonb_build_object('error', 'TREE_NOT_FOUND');
      END IF;
      IF v_tree.owner_token_hash::text <> (p_payload ->> 'tokenHash') THEN
        RETURN jsonb_build_object('error', 'MANAGER_AUTH_FAILED');
      END IF;

      UPDATE trees
      SET accepting_wishes = (p_payload ->> 'acceptingWishes')::boolean,
          updated_at = v_now
      WHERE id = v_tree.id
      RETURNING accepting_wishes INTO v_tree.accepting_wishes;

      RETURN jsonb_build_object('acceptingWishes', v_tree.accepting_wishes);

    ELSE
      RETURN jsonb_build_object('error', 'UNKNOWN_ACTION');
  END CASE;

EXCEPTION
  WHEN invalid_text_representation THEN
    RETURN jsonb_build_object('error', 'INVALID_ID');
END;
$$;

REVOKE ALL ON FUNCTION public.tree_api(text, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.tree_api(text, jsonb) TO service_role;
