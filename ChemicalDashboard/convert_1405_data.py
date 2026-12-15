import sys
import os
import zipfile
import xml.etree.ElementTree as ET
import datetime
import pyodbc
import jdatetime

def parse_time(val):
    if val is None or val == '':
        return datetime.time(0, 0, 0)
    try:
        f = float(val) % 1.0
        tot_sec = int(round(f * 86400))
        h = (tot_sec // 3600) % 24
        m = (tot_sec % 3600) // 60
        s = tot_sec % 60
        return datetime.time(h, m, s)
    except:
        return datetime.time(0, 0, 0)

def shamsi_to_gregorian(sh_str):
    # e.g. 1405/01/11
    if not sh_str:
        return None
    parts = [int(p) for p in sh_str.strip().split('/')]
    j = jdatetime.date(parts[0], parts[1], parts[2])
    g = j.togregorian()
    return datetime.datetime(g.year, g.month, g.day)

def clean_batch_num(val):
    if not val:
        return ''
    try:
        f = float(val)
        if f.is_integer():
            return str(int(f))
        return f'{f:.4f}'.rstrip('0').rstrip('.')
    except:
        return str(val).strip()

def parse_decimal(val, default=0.0):
    if val is None or val == '' or val == '#REF!' or val == '#VALUE!':
        return default
    try:
        return float(val)
    except:
        return default

OUTPUT_TYPE_MAP = {
    'آیزوتروپ': 1,
    'الکل 700': 2,
    'پساب 1300': 3
}

OCCURRENCE_TYPE_MAP = {
    'تعمیرات اضطراری': 1,
    'تصفیه RF': 2,
    'خواب تولید': 3,
    'عوامل خارجی': 4,
    'تعمیرات پیشگیرانه': 5,
    'تعطیلات توافقی': 6,
    'تعطیلات بین دو بچ': 6,
    'کمبود مواد اولیه': 7
}

def read_excel_sheet12(path):
    print(f"Reading {path}...")
    with zipfile.ZipFile(path, 'r') as z:
        shared_strings = []
        if 'xl/sharedStrings.xml' in z.namelist():
            root_ss = ET.fromstring(z.read('xl/sharedStrings.xml'))
            ns_ss = {'ns': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
            for si in root_ss.findall('.//ns:si', ns_ss):
                shared_strings.append(''.join([t.text or '' for t in si.findall('.//ns:t', ns_ss)]))

        with z.open('xl/worksheets/sheet12.xml') as f:
            rows = []
            for event, elem in ET.iterparse(f, events=('end',)):
                if elem.tag.endswith('row'):
                    r_num = int(elem.attrib.get('r'))
                    if r_num > 1:
                        c_dict = {}
                        for c in elem.findall('{http://schemas.openxmlformats.org/spreadsheetml/2006/main}c'):
                            col = ''.join(filter(str.isalpha, c.attrib.get('r')))
                            v = c.find('{http://schemas.openxmlformats.org/spreadsheetml/2006/main}v')
                            val = v.text if v is not None else None
                            if c.attrib.get('t') == 's' and val is not None:
                                val = shared_strings[int(val)]
                            c_dict[col] = val
                        
                        dt = c_dict.get('A')
                        b_raw = c_dict.get('D')
                        if dt and b_raw:
                            rows.append((r_num, c_dict))
                    elem.clear()
    print(f"Loaded {len(rows)} data rows from {os.path.basename(path)}")
    return rows

def group_batches(rows, reactor_id):
    current_main_batch = None
    batches = {}
    
    for r_num, c in rows:
        b_raw = c.get('D')
        try:
            fb = float(b_raw)
            if fb.is_integer():
                current_main_batch = int(fb)
            elif current_main_batch is None:
                current_main_batch = int(fb)
        except:
            if current_main_batch is None:
                current_main_batch = b_raw
        
        main_b = current_main_batch
        if main_b not in batches:
            batches[main_b] = []
        batches[main_b].append((r_num, c))
    
    return batches

def main():
    print("Connecting to SQL Server DESKTOP-3JJDKDN\\SQL2022 (HalalSazan)...")
    conn = pyodbc.connect('Driver={ODBC Driver 17 for SQL Server};Server=DESKTOP-3JJDKDN\\SQL2022;Database=HalalSazan;Trusted_Connection=yes;')
    conn.autocommit = False
    cursor = conn.cursor()

    # Step 1: Read Excel files
    r3_path = r'F:\Code\HalalSazanDashboard\ChemicalDashboard\Docs\1405-NewVersion\Halal sazan-production plan-R3.xlsm'
    r4_path = r'F:\Code\HalalSazanDashboard\ChemicalDashboard\Docs\1405-NewVersion\Halal sazan-production plan-R4.xlsm'
    
    r3_rows = read_excel_sheet12(r3_path)
    r4_rows = read_excel_sheet12(r4_path)

    r3_batches = group_batches(r3_rows, reactor_id=1)
    r4_batches = group_batches(r4_rows, reactor_id=2)

    # Prepare SQL script generation
    sql_script_lines = []
    sql_script_lines.append("USE [HalalSazan];")
    sql_script_lines.append("GO")
    sql_script_lines.append("SET NOCOUNT ON;")
    sql_script_lines.append("BEGIN TRANSACTION;")
    sql_script_lines.append("")

    # Step 2: Delete old 1405 batches except 74 (402137) and 75 (402140)
    print("Identifying 1405 batches to delete...")
    cursor.execute("""
        SELECT BatchId FROM dbo.Batch 
        WHERE BatchId >= 400070 AND BatchId NOT IN (402137, 402140)
    """)
    del_batch_ids = [r[0] for r in cursor.fetchall()]
    print(f"Found {len(del_batch_ids)} batches to delete: {del_batch_ids}")

    if del_batch_ids:
        bids_str = ','.join(str(b) for b in del_batch_ids)
        del_sql = f"""
DELETE FROM dbo.BatchProductionStop WHERE BatchId IN ({bids_str});
DELETE FROM dbo.BatchProductionCommand WHERE BatchId IN ({bids_str});
DELETE FROM dbo.BatchConsumption WHERE BatchId IN ({bids_str});
DELETE FROM dbo.BatchInventory WHERE BatchId IN ({bids_str});
DELETE FROM dbo.BatchProductionLog WHERE BatchId IN ({bids_str});
DELETE FROM dbo.Batch WHERE BatchId IN ({bids_str});
"""
        print("Executing deletion of old 1405 records...")
        cursor.execute(del_sql)
        sql_script_lines.append("-- 1. DELETE OLD 1405 BATCHES AND LOGS (EXCLUDING 74 AND 75)")
        sql_script_lines.append(del_sql.strip())
        sql_script_lines.append("")

    # Next IDs allocation
    next_batch_id = 400070
    next_log_id = 22001
    next_inv_id = 22001
    next_stop_id = 2001

    all_log_inserts = []
    all_inv_inserts = []
    all_stop_inserts = []
    all_batch_inserts = []

    # Process Reactor 3 (ReactorId = 1) and Reactor 4 (ReactorId = 2)
    # Order: R3 batches, then R4 batches
    reactors = [
        (1, 3, r3_batches, 74, 402137),
        (2, 4, r4_batches, 75, 402140)
    ]

    for rid, rnum, b_dict, active_bnum, active_bid in reactors:
        print(f"\nProcessing Reactor {rnum} (ReactorId = {rid})...")
        for mb in sorted(b_dict.keys()):
            batch_rows = b_dict[mb]

            if mb == active_bnum:
                # Active batch!
                print(f"  Handling Active Batch {mb} (BatchId {active_bid})...")
                # For R3 Batch 74, all 49 rows are already in DB (DB has 64 rows).
                # For R4 Batch 75, DB has 8 rows, Excel has 24 rows. Rows 9 to 24 (index 8 to 23) must be appended!
                if mb == 75:
                    print(f"    Appending remaining 16 logs for Batch 75...")
                    step_no = 9
                    prev_log_for_stop = 21290 # last existing log in DB for Batch 75
                    for r_num_xml, c in batch_rows[8:]: # from row 9 to 24
                        log_id = next_log_id
                        next_log_id += 1

                        sh_date = c.get('A')
                        dt_g = shamsi_to_gregorian(sh_date)
                        insp_time = parse_time(c.get('G'))
                        created_dt = dt_g.replace(hour=insp_time.hour, minute=insp_time.minute, second=insp_time.second)
                        b_str = clean_batch_num(c.get('D'))

                        alc_liter = parse_decimal(c.get('H'))
                        alc_deg = parse_decimal(c.get('I'))
                        acid_kg = parse_decimal(c.get('J'))
                        acid_unit = (c.get('K') or '').strip()
                        acid_num = parse_decimal(c.get('L'))
                        in_azeo_type = int(parse_decimal(c.get('M'), 0))
                        in_azeo_amt = parse_decimal(c.get('N'))
                        r_press = parse_decimal(c.get('O'))
                        r_level = parse_decimal(c.get('P'))
                        top_temp = parse_decimal(c.get('Q'))
                        top_press = parse_decimal(c.get('R'))
                        oil_temp = parse_decimal(c.get('S'))
                        oil_press = parse_decimal(c.get('T'))
                        c_water_temp = parse_decimal(c.get('U'))
                        c_water_press = parse_decimal(c.get('V'))
                        c_out_temp = parse_decimal(c.get('W'))
                        reflux_temp = parse_decimal(c.get('X'))
                        reflux_amt = parse_decimal(c.get('Y'))
                        prod_amt = parse_decimal(c.get('AA'))
                        prod_spd = parse_decimal(c.get('AB'))
                        prod_deg = parse_decimal(c.get('AC'))
                        out_type_txt = (c.get('AD') or '').strip()
                        out_type = OUTPUT_TYPE_MAP.get(out_type_txt, None)
                        ag_spd = parse_decimal(c.get('AE'))
                        ag_amt = parse_decimal(c.get('AF'))
                        desc = (c.get('AG') or '').strip()

                        eth_liter = parse_decimal(c.get('AJ'))
                        acid_liter = parse_decimal(c.get('AK'))
                        ea_liter = parse_decimal(c.get('AL'))
                        water_liter = parse_decimal(c.get('AM'))

                        log_record = (
                            log_id, active_bid, insp_time, alc_liter, alc_deg, acid_kg, acid_unit,
                            acid_num, in_azeo_type, in_azeo_amt, r_press, r_level, top_temp,
                            top_press, oil_temp, oil_press, c_water_temp, c_water_press, c_out_temp,
                            reflux_temp, reflux_amt, reflux_temp, prod_amt, prod_spd, prod_deg,
                            ag_spd, ag_amt, desc, created_dt, out_type, dt_g, b_str,
                            eth_liter, water_liter, ea_liter, acid_liter, 1
                        )
                        all_log_inserts.append(log_record)

                        inv_record = (
                            next_inv_id, active_bid, step_no, 0.0, 0.0, 0.0, 0.0,
                            eth_liter, water_liter, ea_liter, created_dt, acid_liter,
                            0.0, 0.0, 0.0, 0.0, 0.0, log_id
                        )
                        all_inv_inserts.append(inv_record)
                        next_inv_id += 1
                        step_no += 1

                        # Check for stops
                        bn_val = c.get('BN')
                        if bn_val is not None and bn_val != '' and parse_decimal(bn_val) > 0:
                            stop_dur = int(round(parse_decimal(bn_val) * 24 * 60))
                            st_type = 1 if c.get('BQ') == 'حین تولید' else 2
                            st_occ = OCCURRENCE_TYPE_MAP.get(c.get('BR'), 6)
                            stop_desc = desc
                            all_stop_inserts.append((
                                next_stop_id, prev_log_for_stop, log_id, active_bid,
                                stop_dur, st_type, st_occ, stop_desc, 1
                            ))
                            next_stop_id += 1

                        prev_log_for_stop = log_id
                continue

            # Regular finished batch
            b_id = next_batch_id
            next_batch_id += 1

            first_sh_date = batch_rows[0][1].get('A')
            first_dt_g = shamsi_to_gregorian(first_sh_date)
            first_time = parse_time(batch_rows[0][1].get('G'))
            manage_date = first_dt_g.replace(hour=first_time.hour, minute=first_time.minute, second=first_time.second)

            batch_record = (b_id, mb, 1, 1, manage_date, rid)
            all_batch_inserts.append(batch_record)

            step_no = 1
            prev_log_for_stop = None

            for r_num_xml, c in batch_rows:
                log_id = next_log_id
                next_log_id += 1

                sh_date = c.get('A')
                dt_g = shamsi_to_gregorian(sh_date)
                insp_time = parse_time(c.get('G'))
                created_dt = dt_g.replace(hour=insp_time.hour, minute=insp_time.minute, second=insp_time.second)
                b_str = clean_batch_num(c.get('D'))

                alc_liter = parse_decimal(c.get('H'))
                alc_deg = parse_decimal(c.get('I'))
                acid_kg = parse_decimal(c.get('J'))
                acid_unit = (c.get('K') or '').strip()
                acid_num = parse_decimal(c.get('L'))
                in_azeo_type = int(parse_decimal(c.get('M'), 0))
                in_azeo_amt = parse_decimal(c.get('N'))
                r_press = parse_decimal(c.get('O'))
                r_level = parse_decimal(c.get('P'))
                top_temp = parse_decimal(c.get('Q'))
                top_press = parse_decimal(c.get('R'))
                oil_temp = parse_decimal(c.get('S'))
                oil_press = parse_decimal(c.get('T'))
                c_water_temp = parse_decimal(c.get('U'))
                c_water_press = parse_decimal(c.get('V'))
                c_out_temp = parse_decimal(c.get('W'))
                reflux_temp = parse_decimal(c.get('X'))
                reflux_amt = parse_decimal(c.get('Y'))
                prod_amt = parse_decimal(c.get('AA'))
                prod_spd = parse_decimal(c.get('AB'))
                prod_deg = parse_decimal(c.get('AC'))
                out_type_txt = (c.get('AD') or '').strip()
                out_type = OUTPUT_TYPE_MAP.get(out_type_txt, None)
                ag_spd = parse_decimal(c.get('AE'))
                ag_amt = parse_decimal(c.get('AF'))
                desc = (c.get('AG') or '').strip()

                eth_liter = parse_decimal(c.get('AJ'))
                acid_liter = parse_decimal(c.get('AK'))
                ea_liter = parse_decimal(c.get('AL'))
                water_liter = parse_decimal(c.get('AM'))

                log_record = (
                    log_id, b_id, insp_time, alc_liter, alc_deg, acid_kg, acid_unit,
                    acid_num, in_azeo_type, in_azeo_amt, r_press, r_level, top_temp,
                    top_press, oil_temp, oil_press, c_water_temp, c_water_press, c_out_temp,
                    reflux_temp, reflux_amt, reflux_temp, prod_amt, prod_spd, prod_deg,
                    ag_spd, ag_amt, desc, created_dt, out_type, dt_g, b_str,
                    eth_liter, water_liter, ea_liter, acid_liter, 1
                )
                all_log_inserts.append(log_record)

                inv_record = (
                    next_inv_id, b_id, step_no, 0.0, 0.0, 0.0, 0.0,
                    eth_liter, water_liter, ea_liter, created_dt, acid_liter,
                    0.0, 0.0, 0.0, 0.0, 0.0, log_id
                )
                all_inv_inserts.append(inv_record)
                next_inv_id += 1
                step_no += 1

                # Stop check
                bn_val = c.get('BN')
                if bn_val is not None and bn_val != '' and parse_decimal(bn_val) > 0:
                    stop_dur = int(round(parse_decimal(bn_val) * 24 * 60))
                    st_type = 1 if c.get('BQ') == 'حین تولید' else 2
                    st_occ = OCCURRENCE_TYPE_MAP.get(c.get('BR'), 6)
                    stop_desc = desc
                    from_id = prev_log_for_stop if prev_log_for_stop is not None else log_id
                    all_stop_inserts.append((
                        next_stop_id, from_id, log_id, b_id,
                        stop_dur, st_type, st_occ, stop_desc, 1
                    ))
                    next_stop_id += 1

                prev_log_for_stop = log_id

    print(f"\nTotal new Batches to insert: {len(all_batch_inserts)}")
    print(f"Total Logs to insert: {len(all_log_inserts)}")
    print(f"Total Inventory rows to insert: {len(all_inv_inserts)}")
    print(f"Total Stops to insert: {len(all_stop_inserts)}")

    # Execute Batch Inserts
    print("Inserting Batches into dbo.Batch...")
    cursor.execute("SET IDENTITY_INSERT dbo.Batch ON;")
    sql_script_lines.append("-- 2. INSERT BATCHES")
    sql_script_lines.append("SET IDENTITY_INSERT dbo.Batch ON;")
    batch_insert_sql = """
    INSERT INTO dbo.Batch (BatchId, BatchNum, IsStarted, IsFinished, ManageDate, ReactorId)
    VALUES (?, ?, ?, ?, ?, ?);
    """
    for b in all_batch_inserts:
        cursor.execute(batch_insert_sql, b)
        sql_script_lines.append(f"INSERT INTO dbo.Batch (BatchId, BatchNum, IsStarted, IsFinished, ManageDate, ReactorId) VALUES ({b[0]}, {b[1]}, {b[2]}, {b[3]}, '{b[4].strftime('%Y-%m-%d %H:%M:%S')}', {b[5]});")
    cursor.execute("SET IDENTITY_INSERT dbo.Batch OFF;")
    sql_script_lines.append("SET IDENTITY_INSERT dbo.Batch OFF;")
    sql_script_lines.append("")

    # Execute Log Inserts in batches of 500
    print("Inserting Logs into dbo.BatchProductionLog...")
    cursor.execute("SET IDENTITY_INSERT dbo.BatchProductionLog ON;")
    sql_script_lines.append("-- 3. INSERT LOGS")
    sql_script_lines.append("SET IDENTITY_INSERT dbo.BatchProductionLog ON;")

    log_sql = """
    INSERT INTO dbo.BatchProductionLog (
        Id, BatchId, InspectionTime, AlcoholLiter, AlcoholDegree, AcidKg, AcidUnit,
        AcidNumber, InputAzeotropeType, InputAzeotropeAmount, ReactorPressure, ReactorLevel,
        DistillationTopTemp, DistillationTopPressure, OilInputTemp, OilInputPressure,
        CondenserWaterTemp, CondenserWaterPressure, CondenserOutWaterTemp, CondenserFluidTemp,
        RefluxAmount, RefluxFluidTemp, ProductAmount, ProductSpeed, ProductDegree,
        AGSpeed, AGAmount, Description, CreatedDate, OutputType, OperatorManualDate,
        BatchNumber, Ethanol_Liter, Water_Liter, EthylAcetate_Liter, Acid_Liter, IsSabt
    ) VALUES (
        ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?
    )
    """
    chunk_size = 500
    for i in range(0, len(all_log_inserts), chunk_size):
        chunk = all_log_inserts[i:i+chunk_size]
        cursor.executemany(log_sql, chunk)
        for l in chunk:
            desc_val = f"N'{l[27]}'" if l[27] else "N''"
            out_val = str(l[29]) if l[29] is not None else "NULL"
            sql_script_lines.append(
                f"INSERT INTO dbo.BatchProductionLog (Id, BatchId, InspectionTime, AlcoholLiter, AlcoholDegree, AcidKg, AcidUnit, AcidNumber, InputAzeotropeType, InputAzeotropeAmount, ReactorPressure, ReactorLevel, DistillationTopTemp, DistillationTopPressure, OilInputTemp, OilInputPressure, CondenserWaterTemp, CondenserWaterPressure, CondenserOutWaterTemp, CondenserFluidTemp, RefluxAmount, RefluxFluidTemp, ProductAmount, ProductSpeed, ProductDegree, AGSpeed, AGAmount, Description, CreatedDate, OutputType, OperatorManualDate, BatchNumber, Ethanol_Liter, Water_Liter, EthylAcetate_Liter, Acid_Liter, IsSabt) "
                f"VALUES ({l[0]}, {l[1]}, '{l[2].strftime('%H:%M:%S')}', {l[3]}, {l[4]}, {l[5]}, N'{l[6]}', {l[7]}, {l[8]}, {l[9]}, {l[10]}, {l[11]}, {l[12]}, {l[13]}, {l[14]}, {l[15]}, {l[16]}, {l[17]}, {l[18]}, {l[19]}, {l[20]}, {l[21]}, {l[22]}, {l[23]}, {l[24]}, {l[25]}, {l[26]}, {desc_val}, '{l[28].strftime('%Y-%m-%d %H:%M:%S')}', {out_val}, '{l[30].strftime('%Y-%m-%d')}', N'{l[31]}', {l[32]}, {l[33]}, {l[34]}, {l[35]}, {l[36]});"
            )

    cursor.execute("SET IDENTITY_INSERT dbo.BatchProductionLog OFF;")
    sql_script_lines.append("SET IDENTITY_INSERT dbo.BatchProductionLog OFF;")
    sql_script_lines.append("")

    # Execute Inventory Inserts
    print("Inserting Inventory into dbo.BatchInventory...")
    cursor.execute("SET IDENTITY_INSERT dbo.BatchInventory ON;")
    sql_script_lines.append("-- 4. INSERT INVENTORY")
    sql_script_lines.append("SET IDENTITY_INSERT dbo.BatchInventory ON;")

    inv_sql = """
    INSERT INTO dbo.BatchInventory (
        Id, BatchId, StepNo, Ethanol_Mol, Water_Mol, Acid_Mol, EthylAcetate_Mol,
        Ethanol_Liter, Water_Liter, EthylAcetate_Liter, CreatedAt, Acid_Liter,
        AlcoholAfterAzeo88_Liter, WaterAfterAzeo88_Liter, AcidAfterAzeo88_Liter,
        EthylAcetateAfterAzeo88_Liter, Azeo88_Liter, LogId
    ) VALUES (
        ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?,
        ?, ?, ?
    )
    """
    for i in range(0, len(all_inv_inserts), chunk_size):
        chunk = all_inv_inserts[i:i+chunk_size]
        cursor.executemany(inv_sql, chunk)
        for iv in chunk:
            sql_script_lines.append(
                f"INSERT INTO dbo.BatchInventory (Id, BatchId, StepNo, Ethanol_Mol, Water_Mol, Acid_Mol, EthylAcetate_Mol, Ethanol_Liter, Water_Liter, EthylAcetate_Liter, CreatedAt, Acid_Liter, AlcoholAfterAzeo88_Liter, WaterAfterAzeo88_Liter, AcidAfterAzeo88_Liter, EthylAcetateAfterAzeo88_Liter, Azeo88_Liter, LogId) "
                f"VALUES ({iv[0]}, {iv[1]}, {iv[2]}, {iv[3]}, {iv[4]}, {iv[5]}, {iv[6]}, {iv[7]}, {iv[8]}, {iv[9]}, '{iv[10].strftime('%Y-%m-%d %H:%M:%S')}', {iv[11]}, {iv[12]}, {iv[13]}, {iv[14]}, {iv[15]}, {iv[16]}, {iv[17]});"
            )

    cursor.execute("SET IDENTITY_INSERT dbo.BatchInventory OFF;")
    sql_script_lines.append("SET IDENTITY_INSERT dbo.BatchInventory OFF;")
    sql_script_lines.append("")

    # Execute Stop Inserts
    print("Inserting Stops into dbo.BatchProductionStop...")
    cursor.execute("SET IDENTITY_INSERT dbo.BatchProductionStop ON;")
    sql_script_lines.append("-- 5. INSERT STOPS")
    sql_script_lines.append("SET IDENTITY_INSERT dbo.BatchProductionStop ON;")

    stop_sql = """
    INSERT INTO dbo.BatchProductionStop (
        Id, FromLogId, ToLogId, BatchId, StopDurationMinutes,
        BatchStopTypeId, BatchStopOccurrenceTypeId, Description, IsSabt
    ) VALUES (
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?
    )
    """
    for s in all_stop_inserts:
        cursor.execute(stop_sql, s)
        s_desc = f"N'{s[7]}'" if s[7] else "N''"
        sql_script_lines.append(
            f"INSERT INTO dbo.BatchProductionStop (Id, FromLogId, ToLogId, BatchId, StopDurationMinutes, BatchStopTypeId, BatchStopOccurrenceTypeId, Description, IsSabt) "
            f"VALUES ({s[0]}, {s[1]}, {s[2]}, {s[3]}, {s[4]}, {s[5]}, {s[6]}, {s_desc}, {s[8]});"
        )

    cursor.execute("SET IDENTITY_INSERT dbo.BatchProductionStop OFF;")
    sql_script_lines.append("SET IDENTITY_INSERT dbo.BatchProductionStop OFF;")
    sql_script_lines.append("")
    sql_script_lines.append("COMMIT TRANSACTION;")
    sql_script_lines.append("PRINT N'All 1405 data successfully imported!';")
    sql_script_lines.append("GO")

    # Commit Transaction to Local Database
    print("Committing transaction on local SQL Server...")
    conn.commit()
    print("Transaction COMMITTED successfully!")

    # Write SQL script file for the production server
    out_sql_file = r'F:\Code\HalalSazanDashboard\ChemicalDashboard\1405_Production_Fix_Script.sql'
    print(f"Writing production SQL script to {out_sql_file}...")
    with open(out_sql_file, 'w', encoding='utf-8') as f:
        f.write('\n'.join(sql_script_lines))
    print(f"Production SQL script written! Size: {os.path.getsize(out_sql_file)} bytes")

if __name__ == '__main__':
    main()
